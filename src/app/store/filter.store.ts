import { Injectable, computed, inject, signal } from '@angular/core';
import { BiFilterState, ScopedFilterChip } from './bi.model';
import { DatasetStore } from './dataset.store';
import { NodeTreeStore } from './node-tree.store';

@Injectable({ providedIn: 'root' })
export class FilterStore {
  private readonly datasetStore = inject(DatasetStore);
  private readonly treeStore = inject(NodeTreeStore);

  private readonly _filters = signal<BiFilterState>({
    dateRange: 'all',
    region: 'all',
    category: 'all',
    search: '',
  });
  readonly filters = this._filters.asReadonly();
  readonly crossFilter = signal<{ dimension: 'region' | 'category'; value: string } | null>(null);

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

  readonly filteredRecords = computed(() => {
    const f = this._filters();
    const cf = this.crossFilter();
    const query = f.search.trim().toLowerCase();
    const maxDays =
      f.dateRange === '7d' ? 7 : f.dateRange === '30d' ? 30 : f.dateRange === '90d' ? 90 : Infinity;

    return this.datasetStore.rawRecords().filter((r) => {
      if (r.daysAgo > maxDays) return false;
      if (f.region !== 'all' && r.region !== f.region) return false;
      if (f.category !== 'all' && r.category !== f.category) return false;
      if (cf && r[cf.dimension] !== cf.value) return false;
      if (
        query &&
        !r.region.toLowerCase().includes(query) &&
        !r.category.toLowerCase().includes(query) &&
        !r.month.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  });

  toggleCrossFilter(dimension: 'region' | 'category', value: string) {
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
    filters?: BiFilterState,
    dashChips?: ScopedFilterChip[],
    secChips?: Record<string, ScopedFilterChip[]>,
    widChips?: Record<string, ScopedFilterChip[]>
  ) {
    if (filters) this._filters.set({ ...filters });
    this._dashboardFilterChips.set(dashChips ?? []);
    this._sectionFilterChips.set(secChips ?? {});
    this._widgetFilterChips.set(widChips ?? {});
  }

  resetAll() {
    this._filters.set({ dateRange: 'all', region: 'all', category: 'all', search: '' });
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
    const dashChips = this._dashboardFilterChips();
    const secChips = this._sectionFilterChips()[this.treeStore.activeSectionId()] ?? [];
    const widChips = widgetId ? this._widgetFilterChips()[widgetId] ?? [] : [];
    const allChips = [...dashChips, ...secChips, ...widChips];
    if (!allChips.length) return base;

    return base.filter((r) =>
      allChips.every((chip) => {
        if (chip.key === 'dateRange') {
          const maxDays =
            chip.value === '7d' ? 7 : chip.value === '30d' ? 30 : chip.value === '90d' ? 90 : Infinity;
          return r.daysAgo <= maxDays;
        }
        if (chip.key === 'region') return r.region === chip.value;
        if (chip.key === 'category') return r.category === chip.value;
        if (chip.key === 'search') {
          const q = chip.value.toLowerCase();
          return (
            r.region.toLowerCase().includes(q) ||
            r.category.toLowerCase().includes(q) ||
            r.month.toLowerCase().includes(q)
          );
        }
        return true;
      })
    );
  }
}
