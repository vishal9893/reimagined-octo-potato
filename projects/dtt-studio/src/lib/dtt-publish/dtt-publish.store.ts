import { Injectable, computed, inject, signal } from '@angular/core';
import {
  countActiveFilters,
  filterDatasetRows,
  patchScopedChipInList,
  removeScopedChipFromList,
  resolveDatasetMetricKey,
  upsertScopedChipInList,
} from '../dtt-core/dtt-utils/dtt-scoped-filters.util';
import { DTT_STUDIO_CONFIG, getDttStorageKey } from 'dtt-studio/config';
import { DashboardCatalogStore } from '../dtt-store/dtt-catalog.store';
import { DatasetStore } from '../dtt-store/dtt-dataset.store';
import { DEFAULT_FILTERS } from '../dtt-store/dtt-filter.store';
import { DEFAULT_SECTIONS } from '../dtt-store/dtt-sample-data';
import {
  ColorPaletteId,
  DttDataRow,
  DttDataset,
  DttFilterScopeLevel,
  DttFilterState,
  LayoutNodeJson,
  SavedWorkspacePayload,
  ScopedFilterChip,
  applyPaletteCssVars,
  isValidPaletteId,
} from '../dtt-store/dtt.model';

@Injectable({ providedIn: 'root' })
export class PublishStore {
  private readonly config = inject(DTT_STUDIO_CONFIG);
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

  readonly activeFilterCount = computed(() =>
    countActiveFilters(
      this.filters(),
      this.crossFilter(),
      this.dashboardFilterChips().length + this.activeSectionChips().length
    )
  );

  constructor() {
    this.loadInitial();
  }

  loadInitial(): void {
    if (typeof localStorage === 'undefined') {
      this.applyPayload({ sections: structuredClone(DEFAULT_SECTIONS), filters: { ...DEFAULT_FILTERS } }, false);
      return;
    }

    const publishedRaw = localStorage.getItem(getDttStorageKey(this.config, 'published_v1'));
    const studioRaw = localStorage.getItem(getDttStorageKey(this.config, 'sections_v1'));
    const source = publishedRaw || studioRaw;
    if (source) {
      this.applyJsonText(source, false);
    } else {
      this.applyPayload({ sections: structuredClone(DEFAULT_SECTIONS), filters: { ...DEFAULT_FILTERS } }, false);
    }
  }

  publishPayload(payload: SavedWorkspacePayload, dashboardId?: string): void {
    if (dashboardId) {
      this.activeDashboardId.set(dashboardId);
      const entry = this.catalog.getById(dashboardId);
      if (entry) this.activeDashboardTitle.set(entry.title);
    }
    this.missingId.set(null);
    this.applyPayload(payload, true);
  }

  loadById(id: string | null): void {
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

  syncFromStudioStorage(): void {
    const dashId = this.activeDashboardId();
    if (dashId) {
      this.loadById(dashId);
      return;
    }
    if (typeof localStorage === 'undefined') return;
    const studioRaw = localStorage.getItem(getDttStorageKey(this.config, 'sections_v1'));
    if (studioRaw) {
      this.applyJsonText(studioRaw, true);
    } else {
      this.loadDefaultSample();
    }
  }

  loadDefaultSample(): void {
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

  private applyPayload(payload: SavedWorkspacePayload, persist: boolean): void {
    const sections = payload.sections?.length ? payload.sections : structuredClone(DEFAULT_SECTIONS);
    this.sections.set(sections);
    this.activeSectionId.set(sections[0]?.id ?? '');
    this.filters.set({ ...DEFAULT_FILTERS, ...(payload.filters ?? {}) });
    this.crossFilter.set(null);
    this.dashboardFilterChips.set(payload.dashboardFilterChips ?? []);
    this.sectionFilterChips.set(payload.sectionFilterChips ?? {});
    this.widgetFilterChips.set(payload.widgetFilterChips ?? {});

    const pal = isValidPaletteId(payload.colorPalette) ? payload.colorPalette : 'superset';
    this.colorPalette.set(pal);
    applyPaletteCssVars(pal);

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
      localStorage.setItem(getDttStorageKey(this.config, 'published_v1'), formatted);
      this.publishedAt.set(new Date().toLocaleTimeString());
    }
  }

  setSection(sectionId: string): void {
    if (this.sections().some((s) => s.id === sectionId)) {
      this.activeSectionId.set(sectionId);
      this.crossFilter.set(null);
    }
  }

  setColorPalette(paletteId: ColorPaletteId): void {
    this.colorPalette.set(paletteId);
    applyPaletteCssVars(paletteId);
    this.syncRawJson();
  }

  updateFilter<K extends keyof DttFilterState>(key: K, value: DttFilterState[K]): void {
    this.filters.update((f) => ({ ...f, [key]: value }));
    this.syncRawJson();
  }

  resetFilters(): void {
    this.filters.set({ ...DEFAULT_FILTERS });
    this.crossFilter.set(null);
    this.syncRawJson();
  }

  addScopedChip(
    level: DttFilterScopeLevel,
    key: keyof DttFilterState,
    value: string,
    targetId?: string
  ): void {
    const cleanVal = value.trim();
    if (!cleanVal) return;
    this.mutateScope(level, (list) => upsertScopedChipInList(list, level, key, cleanVal), targetId);
    this.syncRawJson();
  }

  updateScopedChipValue(
    level: DttFilterScopeLevel,
    chipId: string,
    nextValue: string,
    targetId?: string
  ): void {
    this.mutateScope(level, (list) => patchScopedChipInList(list, chipId, nextValue), targetId);
    this.syncRawJson();
  }

  removeScopedChip(level: DttFilterScopeLevel, chipId: string, targetId?: string): void {
    this.mutateScope(level, (list) => removeScopedChipFromList(list, chipId), targetId);
    this.syncRawJson();
  }

  private mutateScope(
    level: DttFilterScopeLevel,
    updater: (list: ScopedFilterChip[]) => ScopedFilterChip[],
    targetId?: string
  ): void {
    if (level === 'dashboard') {
      this.dashboardFilterChips.update(updater);
    } else if (level === 'section') {
      const secId = targetId || this.activeSectionId();
      if (!secId) return;
      this.sectionFilterChips.update((m) => ({ ...m, [secId]: updater(m[secId] ?? []) }));
    } else if (level === 'widget' && targetId) {
      this.widgetFilterChips.update((m) => ({ ...m, [targetId]: updater(m[targetId] ?? []) }));
    }
  }

  private syncRawJson(): void {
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

  toggleCrossFilter(dimension: string, value: string): void {
    const cur = this.crossFilter();
    if (cur && cur.dimension === dimension && cur.value === value) {
      this.crossFilter.set(null);
    } else {
      this.crossFilter.set({ dimension, value });
    }
  }

  getRowsForWidget(node: LayoutNodeJson): { dataset: DttDataset; rows: DttDataRow[] } {
    const dataset = this.datasetStore.getDatasetById(node.layoutProps?.datasetId);
    const metricKey = resolveDatasetMetricKey(dataset, node.layoutProps?.metric);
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
}
