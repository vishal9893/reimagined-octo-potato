import { Injectable, computed, inject, signal } from '@angular/core';
import { BiDataRow, BiDataset, BiFilterState, ScopedFilterChip } from './bi.model';
import { DatasetStore } from './dataset.store';
import { NodeTreeStore } from './node-tree.store';

export const DEFAULT_FILTERS: BiFilterState = {
  dateRange: 'all',
  region: 'all',
  category: 'all',
  month: 'all',
  channel: 'all',
  priority: 'all',
  minValue: 0,
  search: '',
};

function toMaxDays(range: string): number {
  return range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : Infinity;
}

export function matchesGlobalAndCross(
  r: BiDataRow,
  f: BiFilterState,
  metricKey: string,
  cf: { dimension: string; value: string } | null
): boolean {
  const maxDays = toMaxDays(f.dateRange);
  if (typeof r['daysAgo'] === 'number' && r['daysAgo'] > maxDays) return false;
  if (f.region !== 'all' && 'region' in r && String(r['region']) !== f.region) return false;
  if (f.category !== 'all' && 'category' in r && String(r['category']) !== f.category) return false;
  if (f.month !== 'all' && 'month' in r && String(r['month']) !== f.month) return false;
  if (f.channel !== 'all' && 'channel' in r && String(r['channel']) !== f.channel) return false;
  if (f.priority !== 'all' && 'priority' in r && String(r['priority']) !== f.priority) return false;
  if (Number(f.minValue) > 0 && typeof r[metricKey] === 'number' && Number(r[metricKey]) < Number(f.minValue)) {
    return false;
  }
  if (cf && cf.dimension in r && String(r[cf.dimension]) !== cf.value) return false;

  const query = f.search.trim().toLowerCase();
  if (query) {
    const matched = Object.values(r).some((v) => String(v).toLowerCase().includes(query));
    if (!matched) return false;
  }
  return true;
}

export function matchesFilterChips(r: BiDataRow, chips: ScopedFilterChip[], metricKey: string): boolean {
  return chips.every((chip) => {
    if (chip.key === 'dateRange') {
      if (typeof r['daysAgo'] !== 'number') return true;
      return r['daysAgo'] <= toMaxDays(chip.value);
    }
    if (chip.key === 'minValue') {
      const min = Number(chip.value);
      if (Number.isNaN(min) || typeof r[metricKey] !== 'number') return true;
      return Number(r[metricKey]) >= min;
    }
    if (chip.key === 'search') {
      const q = chip.value.toLowerCase();
      return Object.values(r).some((v) => String(v).toLowerCase().includes(q));
    }
    if (chip.key in r) {
      return String(r[chip.key]).toLowerCase() === chip.value.toLowerCase();
    }
    return true;
  });
}

export function filterDatasetRows(
  rows: BiDataRow[],
  filters: BiFilterState,
  metricKey: string,
  crossFilter: { dimension: string; value: string } | null,
  chips: ScopedFilterChip[]
): BiDataRow[] {
  return rows.filter(
    (r) =>
      matchesGlobalAndCross(r, filters, metricKey, crossFilter) &&
      (!chips.length || matchesFilterChips(r, chips, metricKey))
  );
}

@Injectable({ providedIn: 'root' })
export class FilterStore {
  private readonly datasetStore = inject(DatasetStore);
  private readonly treeStore = inject(NodeTreeStore);

  private readonly _filters = signal<BiFilterState>({ ...DEFAULT_FILTERS });
  readonly filters = this._filters.asReadonly();
  readonly crossFilter = signal<{ dimension: string; value: string } | null>(null);

  private readonly _dashboardFilterChips = signal<ScopedFilterChip[]>([]);
  private readonly _sectionFilterChips = signal<Record<string, ScopedFilterChip[]>>({});
  private readonly _widgetFilterChips = signal<Record<string, ScopedFilterChip[]>>({});

  readonly dashboardFilterChips = this._dashboardFilterChips.asReadonly();
  readonly sectionFilterChips = this._sectionFilterChips.asReadonly();
  readonly widgetFilterChips = this._widgetFilterChips.asReadonly();

  readonly activeSectionFilterChips = computed(
    () => this._sectionFilterChips()[this.treeStore.activeSectionId()] ?? []
  );

  readonly activeWidgetFiltersList = computed(() => {
    const map = this._widgetFilterChips();
    return Object.entries(map)
      .filter(([, chips]) => chips.length > 0)
      .map(([widgetId, chips]) => {
        const node = this.treeStore.getNodeSnapshot(widgetId);
        return {
          widgetId,
          widgetLabel: String(node?.layoutProps?.label ?? widgetId),
          chips,
        };
      });
  });

  readonly activeFilterCount = computed(() => {
    const f = this._filters();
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
    count += this._dashboardFilterChips().length;
    count += this.activeSectionFilterChips().length;
    return count;
  });

  readonly filteredRecords = computed(() => {
    const f = this._filters();
    const cf = this.crossFilter();
    return this.datasetStore
      .rawRecords()
      .filter((r) => matchesGlobalAndCross(r as unknown as BiDataRow, f, 'revenue', cf));
  });

  toggleCrossFilter(dimension: string, value: string) {
    const current = this.crossFilter();
    if (current && current.dimension === dimension && current.value === value) {
      this.crossFilter.set(null);
    } else {
      this.crossFilter.set({ dimension, value });
    }
  }

  updateFilter<K extends keyof BiFilterState>(key: K, value: BiFilterState[K]) {
    this._filters.update((f) => ({ ...f, [key]: value }));
  }

  setAll(
    filters?: Partial<BiFilterState>,
    dashChips?: ScopedFilterChip[],
    secChips?: Record<string, ScopedFilterChip[]>,
    widChips?: Record<string, ScopedFilterChip[]>
  ) {
    if (filters) this._filters.set({ ...DEFAULT_FILTERS, ...filters });
    this._dashboardFilterChips.set(dashChips ?? []);
    this._sectionFilterChips.set(secChips ?? {});
    this._widgetFilterChips.set(widChips ?? {});
  }

  resetAll() {
    this._filters.set({ ...DEFAULT_FILTERS });
    this._dashboardFilterChips.set([]);
    this._sectionFilterChips.set({});
    this._widgetFilterChips.set({});
    this.crossFilter.set(null);
  }

  addScopedChip(
    level: 'dashboard' | 'section' | 'widget',
    key: keyof BiFilterState,
    value: string,
    targetId?: string
  ) {
    const chip: ScopedFilterChip = {
      id: `${level}-${key}-${value}-${crypto.randomUUID().slice(0, 4)}`,
      key,
      value,
      label: `${key}: ${value}`,
    };
    const upsert = (list: ScopedFilterChip[]) => [...list.filter((c) => c.key !== key), chip];

    if (level === 'dashboard') {
      this._dashboardFilterChips.update(upsert);
    } else if (level === 'section') {
      const secId = targetId || this.treeStore.activeSectionId();
      if (!secId) return;
      this._sectionFilterChips.update((m) => ({ ...m, [secId]: upsert(m[secId] ?? []) }));
    } else if (level === 'widget' && targetId) {
      this._widgetFilterChips.update((m) => ({ ...m, [targetId]: upsert(m[targetId] ?? []) }));
    }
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
      this._dashboardFilterChips.update(patchList);
    } else if (level === 'section') {
      const secId = targetId || this.treeStore.activeSectionId();
      this._sectionFilterChips.update((m) => ({
        ...m,
        [secId]: patchList(m[secId] ?? []),
      }));
    } else if (level === 'widget' && targetId) {
      this._widgetFilterChips.update((m) => ({
        ...m,
        [targetId]: patchList(m[targetId] ?? []),
      }));
    }
  }

  removeScopedChip(level: 'dashboard' | 'section' | 'widget', chipId: string, targetId?: string) {
    if (level === 'dashboard') {
      this._dashboardFilterChips.update((l) => l.filter((c) => c.id !== chipId));
    } else if (level === 'section') {
      const secId = targetId || this.treeStore.activeSectionId();
      this._sectionFilterChips.update((m) => ({
        ...m,
        [secId]: (m[secId] ?? []).filter((c) => c.id !== chipId),
      }));
    } else if (level === 'widget' && targetId) {
      this._widgetFilterChips.update((m) => ({
        ...m,
        [targetId]: (m[targetId] ?? []).filter((c) => c.id !== chipId),
      }));
    }
  }

  getRecordsForWidget(widgetId?: string) {
    const base = this.filteredRecords();
    const allChips = this.collectChips(widgetId);
    if (!allChips.length) return base;
    return base.filter((r) => matchesFilterChips(r as unknown as BiDataRow, allChips, 'revenue'));
  }

  getDatasetRowsForWidget(
    datasetId?: string,
    widgetId?: string,
    metricOverride?: string
  ): { dataset: BiDataset; rows: BiDataRow[] } {
    const dataset = this.datasetStore.getDatasetById(datasetId);
    const metricKey =
      metricOverride && dataset.columns.some((c) => c.name === metricOverride)
        ? metricOverride
        : dataset.primaryMetric ?? dataset.columns.find((c) => c.type === 'number')?.name ?? 'revenue';
    const allChips = this.collectChips(widgetId);
    const rows = filterDatasetRows(dataset.rows, this._filters(), metricKey, this.crossFilter(), allChips);
    return { dataset, rows };
  }

  private collectChips(widgetId?: string): ScopedFilterChip[] {
    const dashChips = this._dashboardFilterChips();
    const secChips = this._sectionFilterChips()[this.treeStore.activeSectionId()] ?? [];
    const widChips = widgetId ? this._widgetFilterChips()[widgetId] ?? [] : [];
    return [...dashChips, ...secChips, ...widChips];
  }
}
