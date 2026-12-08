import { Injectable, computed, inject, signal } from '@angular/core';
import {
  DttDataPacket,
  DttRowTransformer,
  DttTransformContext,
} from '../../core/data/dtt-data-pipeline';
import {
  countActiveFilters,
  filterDatasetRows,
  patchScopedChipInList,
  removeScopedChipFromList,
  resolveDatasetMetricKey,
  upsertScopedChipInList,
} from './dtt-scoped-filters.util';
import {
  DttDataRow,
  DttDataset,
  DttDrillStep,
  DttFilterScopeLevel,
  DttFilterState,
  ScopedFilterChip,
  createDefaultFilters,
} from '../../core/models/dtt.model';
import { DttDatasetStore } from '../../core/data/dtt-dataset.store';
import { DttNodeTreeStore } from '../../core/layout/dtt-node-tree.store';

export const DEFAULT_FILTERS: DttFilterState = createDefaultFilters();
export { countActiveFilters, filterDatasetRows, resolveDatasetMetricKey };

@Injectable({ providedIn: 'root' })
export class DttFilterStore implements DttRowTransformer {
  readonly order = 20;
  private readonly datasetStore = inject(DttDatasetStore);
  private readonly treeStore = inject(DttNodeTreeStore);

  private readonly _filters = signal<DttFilterState>(createDefaultFilters());
  readonly filters = this._filters.asReadonly();
  readonly crossFilter = signal<{ dimension: string; value: string } | null>(null);

  private readonly _dashboardFilterChips = signal<ScopedFilterChip[]>([]);
  private readonly _sectionFilterChips = signal<Record<string, ScopedFilterChip[]>>({});
  private readonly _widgetFilterChips = signal<Record<string, ScopedFilterChip[]>>({});
  private readonly _widgetDrillStack = signal<Record<string, DttDrillStep[]>>({});

  readonly dashboardFilterChips = this._dashboardFilterChips.asReadonly();
  readonly sectionFilterChips = this._sectionFilterChips.asReadonly();
  readonly widgetFilterChips = this._widgetFilterChips.asReadonly();
  readonly widgetDrillStack = this._widgetDrillStack.asReadonly();

  readonly activeSectionFilterChips = computed(
    () => this._sectionFilterChips()[this.treeStore.activeSectionId()] ?? []
  );

  readonly activeWidgetFiltersList = computed(() =>
    Object.entries(this._widgetFilterChips())
      .filter(([, chips]) => chips.length > 0)
      .map(([widgetId, chips]) => {
        const node = this.treeStore.getNodeSnapshot(widgetId);
        return {
          widgetId,
          widgetLabel: String(node?.layoutProps?.label ?? widgetId),
          chips,
        };
      })
  );

  readonly activeFilterCount = computed(() =>
    countActiveFilters(
      this._filters(),
      this.crossFilter(),
      this._dashboardFilterChips().length + this.activeSectionFilterChips().length
    )
  );

  toggleCrossFilter(dimension: string, value: string): void {
    const current = this.crossFilter();
    if (current && current.dimension === dimension && current.value === value) {
      this.crossFilter.set(null);
    } else {
      this.crossFilter.set({ dimension, value });
    }
  }

  updateFilter<K extends keyof DttFilterState>(key: K, value: DttFilterState[K]): void {
    this._filters.update((f) => ({ ...f, [key]: value }));
  }

  setAll(
    filters?: Partial<DttFilterState>,
    dashChips?: ScopedFilterChip[],
    secChips?: Record<string, ScopedFilterChip[]>,
    widChips?: Record<string, ScopedFilterChip[]>
  ): void {
    if (filters) this._filters.set({ ...createDefaultFilters(), ...filters });
    this._dashboardFilterChips.set(dashChips ?? []);
    this._sectionFilterChips.set(secChips ?? {});
    this._widgetFilterChips.set(widChips ?? {});
  }

  resetAll(): void {
    this._filters.set(createDefaultFilters());
    this._dashboardFilterChips.set([]);
    this._sectionFilterChips.set({});
    this._widgetFilterChips.set({});
    this._widgetDrillStack.set({});
    this.crossFilter.set(null);
  }

  getWidgetDrillSteps(widgetId: string): DttDrillStep[] {
    return this._widgetDrillStack()[widgetId] ?? [];
  }

  pushWidgetDrill(widgetId: string, dimension: string, value: string): void {
    this._widgetDrillStack.update((map) => {
      const current = map[widgetId] ?? [];
      const existingIdx = current.findIndex((s) => s.dimension === dimension);
      if (existingIdx !== -1 && current[existingIdx].value === value) {
        return map;
      }
      const next =
        existingIdx !== -1
          ? [...current.slice(0, existingIdx), { dimension, value }]
          : [...current, { dimension, value }];
      return { ...map, [widgetId]: next };
    });
  }

  popWidgetDrillTo(widgetId: string, stepIndex: number): void {
    this._widgetDrillStack.update((map) => {
      if (stepIndex < 0) {
        const { [widgetId]: _, ...rest } = map;
        return rest;
      }
      const next = (map[widgetId] ?? []).slice(0, stepIndex + 1);
      return { ...map, [widgetId]: next };
    });
  }

  addScopedChip(
    level: DttFilterScopeLevel,
    key: keyof DttFilterState,
    value: string,
    targetId?: string
  ): void {
    const mutate = (list: ScopedFilterChip[]) => upsertScopedChipInList(list, level, key, value);
    this.mutateScope(level, mutate, targetId);
  }

  updateScopedChipValue(
    level: DttFilterScopeLevel,
    chipId: string,
    nextValue: string,
    targetId?: string
  ): void {
    const mutate = (list: ScopedFilterChip[]) => patchScopedChipInList(list, chipId, nextValue);
    this.mutateScope(level, mutate, targetId);
  }

  removeScopedChip(level: DttFilterScopeLevel, chipId: string, targetId?: string): void {
    const mutate = (list: ScopedFilterChip[]) => removeScopedChipFromList(list, chipId);
    this.mutateScope(level, mutate, targetId);
  }

  transform(packet: DttDataPacket, ctx: DttTransformContext): DttDataPacket {
    const metricKey = resolveDatasetMetricKey(packet.dataset, ctx.metric);
    const allChips = [
      ...this._dashboardFilterChips(),
      ...this.activeSectionFilterChips(),
      ...(ctx.widgetId ? this._widgetFilterChips()[ctx.widgetId] ?? [] : []),
    ];
    const drillSteps = ctx.widgetId ? this._widgetDrillStack()[ctx.widgetId] ?? [] : [];
    const rows = filterDatasetRows(
      packet.rows,
      this._filters(),
      metricKey,
      this.crossFilter(),
      allChips,
      drillSteps
    );
    return { dataset: packet.dataset, rows };
  }

  getDatasetRowsForWidget(
    datasetId?: string,
    widgetId?: string,
    metricOverride?: string
  ): { dataset: DttDataset; rows: DttDataRow[] } {
    const base = this.datasetStore.getRowsForWidget(datasetId, widgetId);
    return this.transform(base, { widgetId, metric: metricOverride });
  }

  private mutateScope(
    level: DttFilterScopeLevel,
    updater: (list: ScopedFilterChip[]) => ScopedFilterChip[],
    targetId?: string
  ): void {
    if (level === 'dashboard') {
      this._dashboardFilterChips.update(updater);
    } else if (level === 'section') {
      const secId = targetId || this.treeStore.activeSectionId();
      if (!secId) return;
      this._sectionFilterChips.update((m) => ({ ...m, [secId]: updater(m[secId] ?? []) }));
    } else if (level === 'widget' && targetId) {
      this._widgetFilterChips.update((m) => ({ ...m, [targetId]: updater(m[targetId] ?? []) }));
    }
  }
}
