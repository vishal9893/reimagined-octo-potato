import { Injectable, computed, inject, signal } from '@angular/core';
import {
  DTT_COLOR_PALETTES,
  DttDataRow,
  DttDataset,
  DttFilterState,
  ColorPaletteId,
  LayoutNodeJson,
  SavedWorkspacePayload,
  ScopedFilterChip,
  getPaletteColors,
} from '../dtt-store/dtt.model';
import { DashboardCatalogStore } from '../dtt-store/dtt-catalog.store';
import { DatasetStore } from '../dtt-store/dtt-dataset.store';
import { DEFAULT_FILTERS, filterDatasetRows } from '../dtt-store/dtt-filter.store';
import { DEFAULT_SECTIONS } from '../dtt-store/dtt-sample-data';

export const PUBLISHED_STORAGE_KEY = 'angular21_superset_published_v1';
const STUDIO_STORAGE_KEY = 'angular21_superset_sections_v1';

@Injectable({ providedIn: 'root' })
export class PublishStore {
  private readonly datasetStore = inject(DatasetStore);
  private readonly catalog = inject(DashboardCatalogStore);

  readonly activeDashboardId = signal<string | null>(null);
  readonly activeDashboardTitle = signal<string>('Published View');
  readonly missingId = signal<string | null>(null);
  readonly sections = signal<LayoutNodeJson[]>([]);
  readonly activeSectionId = signal<string>('');
  readonly filters = signal<DttFilterState>({ ...DEFAULT_FILTERS });
  readonly crossFilter = signal<{ dimension: string; value: string } | null>(null);
  readonly colorPalette = signal<ColorPaletteId>('superset');
  readonly dashboardFilterChips = signal<ScopedFilterChip[]>([]);
  readonly sectionFilterChips = signal<Record<string, ScopedFilterChip[]>>({});
  readonly widgetFilterChips = signal<Record<string, ScopedFilterChip[]>>({});

  readonly rawJsonText = signal<string>('');
  readonly parseError = signal<string | null>(null);
  readonly publishedAt = signal<string | null>(null);

  readonly tabs = computed(() =>
    this.sections().map((sec) => {
      const header = (sec.widgets ?? []).find((w) => w.type === 'header');
      return {
        id: sec.id,
        title: header?.value ?? sec.layoutProps?.label ?? 'Untitled Section',
      };
    })
  );

  readonly activeSection = computed(() => {
    const list = this.sections();
    return list.find((s) => s.id === this.activeSectionId()) ?? list[0] ?? null;
  });

  readonly activeRows = computed(() =>
    (this.activeSection()?.widgets ?? []).filter((w) => w.type === 'row')
  );

  readonly activeSectionChips = computed(
    () => this.sectionFilterChips()[this.activeSectionId()] ?? []
  );

  readonly activeFilterCount = computed(() => {
    const f = this.filters();
    let count = 0;
    if (f.dateRange !== 'all') count++;
    if (f.region !== 'all') count++;
    if (f.category !== 'all') count++;
    if (f.month !== 'all') count++;
    if (f.channel !== 'all') count++;
    if (f.priority !== 'all') count++;
    if (Number(f.minValue) > 0) count++;
    if (f.search.trim()) count++;
    if (this.crossFilter()) count++;
    count += this.dashboardFilterChips().length;
    count += this.activeSectionChips().length;
    return count;
  });

  constructor() {
    this.loadInitial();
  }

  loadInitial() {
    if (typeof localStorage === 'undefined') {
      this.applyPayload({ sections: structuredClone(DEFAULT_SECTIONS), filters: { ...DEFAULT_FILTERS } }, false);
      return;
    }

    const publishedRaw = localStorage.getItem(PUBLISHED_STORAGE_KEY);
    const studioRaw = localStorage.getItem(STUDIO_STORAGE_KEY);
    const source = publishedRaw || studioRaw;
    if (source) {
      this.applyJsonText(source, false);
    } else {
      this.applyPayload({ sections: structuredClone(DEFAULT_SECTIONS), filters: { ...DEFAULT_FILTERS } }, false);
    }
  }

  publishPayload(payload: SavedWorkspacePayload, dashboardId?: string) {
    if (dashboardId) {
      this.activeDashboardId.set(dashboardId);
      const entry = this.catalog.getById(dashboardId);
      if (entry) this.activeDashboardTitle.set(entry.title);
    }
    this.missingId.set(null);
    this.applyPayload(payload, true);
  }

  loadById(id: string | null) {
    if (!id) {
      this.activeDashboardId.set(null);
      this.activeDashboardTitle.set('Published View');
      this.missingId.set(null);
      this.loadInitial();
      return;
    }
    const entry = this.catalog.getById(id);
    if (!entry) {
      this.activeDashboardId.set(null);
      this.missingId.set(id);
      this.sections.set([]);
      return;
    }
    this.missingId.set(null);
    this.activeDashboardId.set(entry.id);
    this.activeDashboardTitle.set(entry.title);
    this.applyPayload(entry.payload, false);
  }

  syncFromStudioStorage() {
    const dashId = this.activeDashboardId();
    if (dashId) {
      this.loadById(dashId);
      return;
    }
    if (typeof localStorage === 'undefined') return;
    const studioRaw = localStorage.getItem(STUDIO_STORAGE_KEY);
    if (studioRaw) {
      this.applyJsonText(studioRaw, true);
    } else {
      this.loadDefaultSample();
    }
  }

  loadDefaultSample() {
    this.applyPayload(
      {
        sections: structuredClone(DEFAULT_SECTIONS),
        filters: { ...DEFAULT_FILTERS },
        colorPalette: 'superset',
      },
      true
    );
  }

  applyJsonText(jsonStr: string, persist = true): boolean {
    const trimmed = jsonStr.trim();
    if (!trimmed) {
      this.parseError.set('JSON input is empty.');
      return false;
    }

    try {
      const parsed = JSON.parse(trimmed) as SavedWorkspacePayload | LayoutNodeJson[] | LayoutNodeJson;
      let payload: SavedWorkspacePayload;

      if (Array.isArray(parsed)) {
        payload = { sections: parsed, filters: { ...DEFAULT_FILTERS } };
      } else if (parsed && typeof parsed === 'object' && 'sections' in parsed && Array.isArray(parsed.sections)) {
        payload = parsed as SavedWorkspacePayload;
      } else if (parsed && typeof parsed === 'object' && 'type' in parsed && parsed.type === 'section') {
        payload = { sections: [parsed as LayoutNodeJson], filters: { ...DEFAULT_FILTERS } };
      } else {
        this.parseError.set('Invalid dashboard JSON: expected { "sections": [...] } or a section array.');
        return false;
      }

      if (!payload.sections.length) {
        this.parseError.set('Dashboard JSON contains zero sections.');
        return false;
      }

      this.applyPayload(payload, persist);
      this.parseError.set(null);
      return true;
    } catch (err) {
      this.parseError.set(err instanceof Error ? `JSON syntax error: ${err.message}` : 'Invalid JSON.');
      return false;
    }
  }

  private applyPayload(payload: SavedWorkspacePayload, persist: boolean) {
    const sections = payload.sections?.length ? payload.sections : structuredClone(DEFAULT_SECTIONS);
    this.sections.set(sections);
    this.activeSectionId.set(sections[0]?.id ?? '');
    this.filters.set({ ...DEFAULT_FILTERS, ...(payload.filters ?? {}) });
    this.crossFilter.set(null);
    this.dashboardFilterChips.set(payload.dashboardFilterChips ?? []);
    this.sectionFilterChips.set(payload.sectionFilterChips ?? {});
    this.widgetFilterChips.set(payload.widgetFilterChips ?? {});

    const pal =
      payload.colorPalette && DTT_COLOR_PALETTES.some((p) => p.id === payload.colorPalette)
        ? payload.colorPalette
        : 'superset';
    this.colorPalette.set(pal);
    this.applyPaletteCssVars(pal);

    const normalized: SavedWorkspacePayload = {
      sections,
      filters: this.filters(),
      colorPalette: pal,
      dashboardFilterChips: this.dashboardFilterChips(),
      sectionFilterChips: this.sectionFilterChips(),
      widgetFilterChips: this.widgetFilterChips(),
    };
    const formatted = JSON.stringify(normalized, null, 2);
    this.rawJsonText.set(formatted);

    if (persist && typeof localStorage !== 'undefined') {
      localStorage.setItem(PUBLISHED_STORAGE_KEY, formatted);
      this.publishedAt.set(new Date().toLocaleTimeString());
    }
  }

  setSection(sectionId: string) {
    if (this.sections().some((s) => s.id === sectionId)) {
      this.activeSectionId.set(sectionId);
      this.crossFilter.set(null);
    }
  }

  setColorPalette(paletteId: ColorPaletteId) {
    this.colorPalette.set(paletteId);
    this.applyPaletteCssVars(paletteId);
    this.syncRawJson();
  }

  updateFilter<K extends keyof DttFilterState>(key: K, value: DttFilterState[K]) {
    this.filters.update((f) => ({ ...f, [key]: value }));
    this.syncRawJson();
  }

  resetFilters() {
    this.filters.set({ ...DEFAULT_FILTERS });
    this.crossFilter.set(null);
    this.syncRawJson();
  }

  addScopedChip(
    level: 'dashboard' | 'section' | 'widget',
    key: keyof DttFilterState,
    value: string,
    targetId?: string
  ) {
    const cleanVal = value.trim();
    if (!cleanVal) return;
    const chip: ScopedFilterChip = {
      id: `${level}-${key}-${cleanVal}-${crypto.randomUUID().slice(0, 4)}`,
      key,
      value: cleanVal,
      label: `${key}: ${cleanVal}`,
    };
    const upsert = (list: ScopedFilterChip[]) => [...list.filter((c) => c.key !== key), chip];

    if (level === 'dashboard') {
      this.dashboardFilterChips.update(upsert);
    } else if (level === 'section') {
      const secId = targetId || this.activeSectionId();
      if (!secId) return;
      this.sectionFilterChips.update((m) => ({ ...m, [secId]: upsert(m[secId] ?? []) }));
    } else if (level === 'widget' && targetId) {
      this.widgetFilterChips.update((m) => ({ ...m, [targetId]: upsert(m[targetId] ?? []) }));
    }
    this.syncRawJson();
  }

  updateScopedChipValue(
    level: 'dashboard' | 'section' | 'widget',
    chipId: string,
    nextValue: string,
    targetId?: string
  ) {
    const patchList = (list: ScopedFilterChip[]) =>
      list.map((c) =>
        c.id === chipId ? { ...c, value: nextValue, label: `${c.key}: ${nextValue}` } : c
      );

    if (level === 'dashboard') {
      this.dashboardFilterChips.update(patchList);
    } else if (level === 'section') {
      const secId = targetId || this.activeSectionId();
      this.sectionFilterChips.update((m) => ({
        ...m,
        [secId]: patchList(m[secId] ?? []),
      }));
    } else if (level === 'widget' && targetId) {
      this.widgetFilterChips.update((m) => ({
        ...m,
        [targetId]: patchList(m[targetId] ?? []),
      }));
    }
    this.syncRawJson();
  }

  removeScopedChip(level: 'dashboard' | 'section' | 'widget', chipId: string, targetId?: string) {
    if (level === 'dashboard') {
      this.dashboardFilterChips.update((l) => l.filter((c) => c.id !== chipId));
    } else if (level === 'section') {
      const secId = targetId || this.activeSectionId();
      this.sectionFilterChips.update((m) => ({
        ...m,
        [secId]: (m[secId] ?? []).filter((c) => c.id !== chipId),
      }));
    } else if (level === 'widget' && targetId) {
      this.widgetFilterChips.update((m) => ({
        ...m,
        [targetId]: (m[targetId] ?? []).filter((c) => c.id !== chipId),
      }));
    }
    this.syncRawJson();
  }

  private syncRawJson() {
    const normalized: SavedWorkspacePayload = {
      sections: this.sections(),
      filters: this.filters(),
      colorPalette: this.colorPalette(),
      dashboardFilterChips: this.dashboardFilterChips(),
      sectionFilterChips: this.sectionFilterChips(),
      widgetFilterChips: this.widgetFilterChips(),
    };
    this.rawJsonText.set(JSON.stringify(normalized, null, 2));
  }

  toggleCrossFilter(dimension: string, value: string) {
    const cur = this.crossFilter();
    if (cur && cur.dimension === dimension && cur.value === value) {
      this.crossFilter.set(null);
    } else {
      this.crossFilter.set({ dimension, value });
    }
  }

  getRowsForWidget(node: LayoutNodeJson): { dataset: DttDataset; rows: DttDataRow[] } {
    const dataset = this.datasetStore.getDatasetById(node.layoutProps?.datasetId);
    const metricRaw = node.layoutProps?.metric === 'growth' ? 'growthPct' : node.layoutProps?.metric;
    const metricKey =
      metricRaw && dataset.columns.some((c) => c.name === metricRaw)
        ? metricRaw
        : dataset.primaryMetric ?? dataset.columns.find((c) => c.type === 'number')?.name ?? 'revenue';

    const chips = [
      ...this.dashboardFilterChips(),
      ...this.activeSectionChips(),
      ...(this.widgetFilterChips()[node.id] ?? []),
    ];

    const rows = filterDatasetRows(dataset.rows, this.filters(), metricKey, this.crossFilter(), chips);
    return { dataset, rows };
  }

  getWidgetChips(widgetId: string): ScopedFilterChip[] {
    return this.widgetFilterChips()[widgetId] ?? [];
  }

  private applyPaletteCssVars(paletteId: ColorPaletteId) {
    if (typeof document === 'undefined') return;
    const colors = getPaletteColors(paletteId);
    const root = document.documentElement.style;
    root.setProperty('--chart-1', colors[0]);
    root.setProperty('--chart-2', colors[1]);
    root.setProperty('--chart-3', colors[2]);
    root.setProperty('--chart-4', colors[3]);
  }
}
