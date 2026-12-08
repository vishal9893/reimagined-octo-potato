import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, finalize, of } from 'rxjs';
import { generateId } from '../dtt-core/dtt-utils/dtt-id-generator.util';
import {
  countActiveFilters,
  filterDatasetRows,
  patchScopedChipInList,
  removeScopedChipFromList,
  resolveDatasetMetricKey,
  upsertScopedChipInList,
} from '../dtt-core/dtt-utils/dtt-scoped-filters.util';
import { DTT_API_ENDPOINTS } from './dtt-storage.config';
import {
  DTT_FILTER_DEFINITIONS,
  DttDataRow,
  DttDataset,
  DttDrillStep,
  DttFilterDefinition,
  DttFilterPreset,
  DttFilterScopeLevel,
  DttFilterState,
  ScopedFilterChip,
  createDefaultFilters,
} from './dtt.model';
import { DttDatasetStore } from './dtt-dataset.store';
import { DttNodeTreeStore } from './dtt-node-tree.store';

export const DEFAULT_FILTERS: DttFilterState = createDefaultFilters();
export { countActiveFilters, filterDatasetRows, resolveDatasetMetricKey };

@Injectable({ providedIn: 'root' })
export class DttFilterStore {
  private readonly http = inject(HttpClient);
  private readonly datasetStore = inject(DttDatasetStore);
  private readonly treeStore = inject(DttNodeTreeStore);

  private readonly _filterDefinitions = signal<DttFilterDefinition[]>(DTT_FILTER_DEFINITIONS);
  private readonly _filterPresets = signal<DttFilterPreset[]>([]);
  private readonly _isLoadingPresets = signal(false);
  private readonly _presetError = signal<string | null>(null);

  readonly filterDefinitions = this._filterDefinitions.asReadonly();
  readonly filterPresets = this._filterPresets.asReadonly();
  readonly isLoadingPresets = this._isLoadingPresets.asReadonly();
  readonly presetError = this._presetError.asReadonly();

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

  constructor() {
    this.loadFiltersFromApi();
  }

  loadFiltersFromApi(): void {
    this._isLoadingPresets.set(true);
    this._presetError.set(null);

    this.http
      .get<{ definitions?: DttFilterDefinition[]; presets?: DttFilterPreset[] }>(DTT_API_ENDPOINTS.filters)
      .pipe(
        catchError(() => {
          this._presetError.set('Failed to load filter presets from API.');
          return of(null);
        }),
        finalize(() => this._isLoadingPresets.set(false))
      )
      .subscribe((res) => {
        if (!res) return;
        if (Array.isArray(res.definitions) && res.definitions.length) {
          this._filterDefinitions.set(res.definitions);
        }
        if (Array.isArray(res.presets)) {
          const custom = this._filterPresets().filter((p) => p.custom);
          this._filterPresets.set([...res.presets, ...custom]);
        }
      });
  }

  createCustomPreset(key: keyof DttFilterState, value: string): void {
    const val = value.trim();
    if (!val) return;
    const id = generateId('custom', 6);
    this._filterPresets.update((list) => [
      ...list,
      { id, key, value: val, label: `${key}: ${val}`, custom: true },
    ]);
  }

  removeCustomPreset(id: string): void {
    this._filterPresets.update((list) => list.filter((f) => f.id !== id));
  }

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

  getDatasetRowsForWidget(
    datasetId?: string,
    widgetId?: string,
    metricOverride?: string
  ): { dataset: DttDataset; rows: DttDataRow[] } {
    const { dataset, rows: sourceRows } = this.datasetStore.getRowsForWidget(datasetId, widgetId);
    const metricKey = resolveDatasetMetricKey(dataset, metricOverride);
    const allChips = [
      ...this._dashboardFilterChips(),
      ...this.activeSectionFilterChips(),
      ...(widgetId ? this._widgetFilterChips()[widgetId] ?? [] : []),
    ];
    const drillSteps = widgetId ? this._widgetDrillStack()[widgetId] ?? [] : [];
    const rows = filterDatasetRows(
      sourceRows,
      this._filters(),
      metricKey,
      this.crossFilter(),
      allChips,
      drillSteps
    );
    return { dataset, rows };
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
