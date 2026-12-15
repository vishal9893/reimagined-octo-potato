import { HttpClient, HttpParams } from '@angular/common/http';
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
  DragPayload,
  DTT_FILTER_DEFINITIONS,
  DttChartColumnFilterGroup,
  DttDataRow,
  DttDataset,
  DttDrillStep,
  DttFieldItem,
  DttFilterDefinition,
  DttFilterPreset,
  DttFilterScopeLevel,
  DttFilterState,
  DttWidgetSummary,
  ScopedChipOptions,
  ScopedFilterChip,
  createDefaultFilters,
  extractFilterDropData,
} from './dtt.model';
import { DttDatasetStore } from './dtt-dataset.store';
import { DttNodeTreeStore } from './dtt-node-tree.store';

export const DEFAULT_FILTERS: DttFilterState = createDefaultFilters();
export { countActiveFilters, filterDatasetRows, resolveDatasetMetricKey };

export interface DttFilterHistorySnapshot {
  filters: DttFilterState;
  crossFilter: { dimension: string; value: string } | null;
  dashboardFilterChips: ScopedFilterChip[];
  sectionFilterChips: Record<string, ScopedFilterChip[]>;
  widgetFilterChips: Record<string, ScopedFilterChip[]>;
  widgetDrillStack: Record<string, DttDrillStep[]>;
}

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
  private readonly _chartColumnGroups = signal<DttChartColumnFilterGroup[]>([]);
  private readonly _filterDropError = signal<string | null>(null);
  private filterDropErrorTimer: ReturnType<typeof setTimeout> | null = null;

  readonly dashboardFilterChips = this._dashboardFilterChips.asReadonly();
  readonly sectionFilterChips = this._sectionFilterChips.asReadonly();
  readonly widgetFilterChips = this._widgetFilterChips.asReadonly();
  readonly widgetDrillStack = this._widgetDrillStack.asReadonly();
  readonly chartColumnGroups = this._chartColumnGroups.asReadonly();
  readonly filterDropError = this._filterDropError.asReadonly();

  /** Active dashboard fields merged across charts on dashboard, tagged with which charts have each field. */
  readonly activeChartFields = computed<DttFieldItem[]>(() => {
    const groups = this._chartColumnGroups();
    if (!groups.length) return [];

    const merged = new Map<string, DttFieldItem>();
    for (const group of groups) {
      const liveNode = this.treeStore.getNodeSnapshot(group.widgetId);
      const chartLabel = String(liveNode?.layoutProps?.label ?? group.widgetLabel);

      for (const col of group.columns) {
        const key = `${col.datasetId}::${col.name}`;
        const existing = merged.get(key);
        const categoryLabel: 'Dimension' | 'Metric' =
          col.type === 'number' ? 'Metric' : 'Dimension';
        if (existing) {
          const widgetIds = existing.widgetIds?.includes(group.widgetId)
            ? existing.widgetIds
            : [...(existing.widgetIds ?? []), group.widgetId];
          const chartNames = existing.chartNames?.includes(chartLabel)
            ? existing.chartNames
            : [...(existing.chartNames ?? []), chartLabel];
          merged.set(key, {
            ...existing,
            categoryLabel,
            widgetIds,
            chartNames,
          });
        } else {
          merged.set(key, {
            ...col,
            categoryLabel,
            widgetIds: [group.widgetId],
            chartNames: [chartLabel],
          });
        }
      }
    }

    const activeDsIds = new Set(groups.map((g) => g.datasetId));
    for (const cf of this.datasetStore.customFields()) {
      if (cf.datasetId === 'custom' || activeDsIds.has(cf.datasetId)) {
        const categoryLabel: 'Dimension' | 'Metric' =
          cf.type === 'number' ? 'Metric' : 'Dimension';
        merged.set(`custom::${cf.id}`, {
          ...cf,
          categoryLabel,
          widgetIds: groups.map((g) => g.widgetId),
          chartNames: ['Custom Field'],
        });
      }
    }

    return [...merged.values()];
  });

  readonly activeChartFieldNames = computed(
    () => new Set(this.activeChartFields().map((f) => f.name))
  );

  readonly activeChartCategories = computed<('Dimension' | 'Metric')[]>(() => {
    const cats = new Set<'Dimension' | 'Metric'>();
    for (const f of this.activeChartFields()) {
      cats.add(f.type === 'number' ? 'Metric' : 'Dimension');
    }
    return [...cats];
  });

  readonly activeChartFilterPresets = computed<DttFilterPreset[]>(() => {
    const activeNames = this.activeChartFieldNames();
    if (!activeNames.size) return [];
    return this._filterPresets().filter(
      (p) =>
        activeNames.has(p.key) ||
        (p.key === 'dateRange' && activeNames.has('daysAgo'))
    );
  });

  /** Groups fields strictly by each chart on the dashboard so UI displays Category/Chart -> its fields. */
  readonly chartGroupedFields = computed(() => {
    const fieldByDsAndName = new Map(
      this.activeChartFields().map((f) => [`${f.datasetId}::${f.name}`, f])
    );
    const customFields = this.activeChartFields().filter((f) => f.custom);

    return this._chartColumnGroups().map((group) => {
      const liveNode = this.treeStore.getNodeSnapshot(group.widgetId);
      const chartName = String(liveNode?.layoutProps?.label ?? group.widgetLabel);
      const ds = this.datasetStore.getDatasetById(group.datasetId);
      const cols = group.columns.map(
        (col) => fieldByDsAndName.get(`${col.datasetId}::${col.name}`) ?? col
      );
      const extraCustom = customFields.filter(
        (cf) => cf.datasetId === 'custom' || cf.datasetId === group.datasetId
      );
      return {
        widgetId: group.widgetId,
        chartName,
        datasetId: group.datasetId,
        datasetName: ds.label ?? ds.name,
        isLoading: !!group.isLoading,
        error: group.error ?? null,
        fields: [...cols, ...extraCustom],
      };
    });
  });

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

  createCustomPreset(
    key: string,
    value: string,
    options?: ScopedChipOptions
  ): void {
    const cleanKey = key.trim();
    const val = value.trim();
    if (!cleanKey || !val) return;
    const id = generateId('custom', 6);
    this._filterPresets.update((list) => [
      ...list,
      {
        id,
        key: cleanKey,
        value: val,
        label: `${cleanKey}: ${val}`,
        custom: true,
        ...(options?.fieldType ? { fieldType: options.fieldType } : {}),
        ...(options?.datasetId ? { datasetId: options.datasetId } : {}),
        ...(options?.data ? { data: options.data } : {}),
      },
    ]);
  }

  addPresetFromDragPayload(payload: DragPayload): boolean {
    const resolved = extractFilterDropData(payload);
    if (!resolved) return false;
    this.createCustomPreset(resolved.key, resolved.value, {
      fieldType: resolved.fieldType,
      datasetId: resolved.datasetId,
      data: resolved.data,
    });
    return true;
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

  exportHistorySnapshot(): DttFilterHistorySnapshot {
    return {
      filters: { ...this._filters() },
      crossFilter: this.crossFilter() ? { ...this.crossFilter()! } : null,
      dashboardFilterChips: structuredClone(this._dashboardFilterChips()),
      sectionFilterChips: structuredClone(this._sectionFilterChips()),
      widgetFilterChips: structuredClone(this._widgetFilterChips()),
      widgetDrillStack: structuredClone(this._widgetDrillStack()),
    };
  }

  restoreHistorySnapshot(snapshot: DttFilterHistorySnapshot): void {
    this._filters.set({ ...createDefaultFilters(), ...snapshot.filters });
    this.crossFilter.set(snapshot.crossFilter ? { ...snapshot.crossFilter } : null);
    this._dashboardFilterChips.set(structuredClone(snapshot.dashboardFilterChips ?? []));
    this._sectionFilterChips.set(structuredClone(snapshot.sectionFilterChips ?? {}));
    this._widgetFilterChips.set(structuredClone(snapshot.widgetFilterChips ?? {}));
    this._widgetDrillStack.set(structuredClone(snapshot.widgetDrillStack ?? {}));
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

  clearFilterDropError(): void {
    if (this.filterDropErrorTimer) {
      clearTimeout(this.filterDropErrorTimer);
      this.filterDropErrorTimer = null;
    }
    this._filterDropError.set(null);
  }

  private setFilterDropError(msg: string): void {
    this.clearFilterDropError();
    this._filterDropError.set(msg);
    if (typeof window !== 'undefined') {
      this.filterDropErrorTimer = setTimeout(() => {
        this._filterDropError.set(null);
        this.filterDropErrorTimer = null;
      }, 4500);
    }
  }

  private getSectionWidgetIds(sectionId: string): string[] {
    if (!sectionId) return [];
    const result: string[] = [];
    const visit = (id: string) => {
      const node = this.treeStore.getNodeSnapshot(id);
      if (!node) return;
      if (node.type === 'chart' || node.type === 'grid') {
        result.push(node.id);
        return;
      }
      for (const cid of node.childIds) visit(cid);
    };
    visit(sectionId);
    return result;
  }

  validateFilterForTarget(
    level: DttFilterScopeLevel,
    key: string,
    targetId?: string,
    datasetId?: string
  ): { valid: boolean; reason?: string } {
    const cleanKey = key.trim();
    if (!cleanKey) {
      return { valid: false, reason: 'Invalid empty field name.' };
    }

    if (level === 'widget') {
      if (!targetId) {
        return { valid: false, reason: `No target chart specified for field "${cleanKey}".` };
      }
      const widgetNode = this.treeStore.getNodeSnapshot(targetId);
      if (!widgetNode) {
        return { valid: false, reason: `Target chart "${targetId}" no longer exists.` };
      }
      const widgetLabel = String(widgetNode.layoutProps?.label ?? widgetNode.id);
      const widgetDsId =
        typeof widgetNode.layoutProps?.datasetId === 'string'
          ? widgetNode.layoutProps.datasetId
          : undefined;
      const ds = this.datasetStore.getDatasetById(widgetDsId);
      const group = this._chartColumnGroups().find((g) => g.widgetId === targetId);
      const cols = group?.columns.length ? group.columns : ds.columns;
      const colNames = new Set(cols.map((c) => c.name));

      const isGlobalMatch =
        (cleanKey === 'dateRange' && colNames.has('daysAgo')) ||
        cleanKey === 'minValue' ||
        cleanKey === 'search';

      if (isGlobalMatch) {
        return { valid: true };
      }

      if (!colNames.has(cleanKey)) {
        return {
          valid: false,
          reason: `Field "${cleanKey}" is not related to chart "${widgetLabel}" (${ds.label ?? ds.name}).`,
        };
      }

      if (datasetId && datasetId !== 'custom' && datasetId !== ds.id) {
        const sourceDs = this.datasetStore.getDatasetById(datasetId);
        return {
          valid: false,
          reason: `Field "${cleanKey}" from "${sourceDs.label ?? sourceDs.name}" does not belong to chart "${widgetLabel}" (${ds.label ?? ds.name}).`,
        };
      }

      return { valid: true };
    }

    if (level === 'section') {
      const secId = targetId || this.treeStore.activeSectionId();
      const widgetIds = this.getSectionWidgetIds(secId);
      if (!widgetIds.length) return { valid: true };
      const anyValid = widgetIds.some(
        (wId) => this.validateFilterForTarget('widget', cleanKey, wId, datasetId).valid
      );
      if (!anyValid) {
        return {
          valid: false,
          reason: `Field "${cleanKey}" is not related to any chart in the active section.`,
        };
      }
      return { valid: true };
    }

    const allWidgets = this.treeStore.getAllWidgetRefs();
    if (!allWidgets.length) return { valid: true };
    const anyValid = allWidgets.some(
      (w) => this.validateFilterForTarget('widget', cleanKey, w.widgetId, datasetId).valid
    );
    if (!anyValid) {
      return {
        valid: false,
        reason: `Field "${cleanKey}" is not related to any chart on this dashboard.`,
      };
    }
    return { valid: true };
  }

  isPayloadCompatibleWithWidget(widgetId: string, payload: DragPayload | null | undefined): boolean {
    if (!payload) return false;
    const resolved = extractFilterDropData(payload);
    if (!resolved) return false;
    return this.validateFilterForTarget('widget', resolved.key, widgetId, resolved.datasetId).valid;
  }

  addScopedChip(
    level: DttFilterScopeLevel,
    key: string,
    value: string,
    targetId?: string,
    options?: ScopedChipOptions
  ): boolean {
    const check = this.validateFilterForTarget(level, key, targetId, options?.datasetId);
    if (!check.valid) {
      this.setFilterDropError(check.reason ?? `Field "${key}" is not related to target chart.`);
      return false;
    }
    this.clearFilterDropError();
    const mutate = (list: ScopedFilterChip[]) =>
      upsertScopedChipInList(list, level, key, value, options);
    this.mutateScope(level, mutate, targetId);
    return true;
  }

  applyFilterDragPayload(
    level: DttFilterScopeLevel,
    payload: DragPayload,
    targetId?: string
  ): boolean {
    const resolved = extractFilterDropData(payload);
    if (!resolved) return false;
    return this.addScopedChip(level, resolved.key, resolved.value, targetId, {
      fieldType: resolved.fieldType,
      datasetId: resolved.datasetId,
      data: resolved.data,
    });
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

  loadChartColumnsFromApi(widget: DttWidgetSummary): void {
    const ds = this.datasetStore.getDatasetById(widget.datasetId);
    const datasetId = widget.datasetId ?? ds.id;

    this._chartColumnGroups.update((groups) => {
      const rest = groups.filter((g) => g.widgetId !== widget.id);
      return [
        {
          widgetId: widget.id,
          widgetLabel: widget.label,
          datasetId,
          columns: [],
          isLoading: true,
          error: null,
        },
        ...rest,
      ];
    });

    const params = new HttpParams()
      .set('widgetId', widget.id)
      .set('datasetId', datasetId)
      .set('label', widget.label);

    this.http
      .get<{
        widgetId: string;
        widgetLabel?: string;
        datasetId: string;
        columns: DttFieldItem[];
      }>(DTT_API_ENDPOINTS.chartColumns, { params })
      .pipe(catchError(() => of(null)))
      .subscribe((res) => {
        const currentNode = this.treeStore.getNodeSnapshot(widget.id);
        if (!currentNode) {
          this.removeChartColumnGroup(widget.id);
          return;
        }

        const liveLabel = String(currentNode.layoutProps?.label ?? widget.label);
        const rawCols =
          ds.kind === 'virtual' || (!res && ds.columns.length)
            ? this.datasetStore.allFields().filter((f) => f.datasetId === ds.id)
            : res?.columns ?? [];

        const columns: DttFieldItem[] = rawCols.map((col) => ({
          ...col,
          categoryLabel: col.type === 'number' ? 'Metric' : 'Dimension',
          widgetIds: [widget.id],
          chartNames: [liveLabel],
        }));

        this._chartColumnGroups.update((groups) =>
          groups.map((g) =>
            g.widgetId === widget.id
              ? {
                  ...g,
                  widgetLabel: liveLabel,
                  datasetId: ds.kind === 'virtual' ? ds.id : res?.datasetId ?? datasetId,
                  columns,
                  isLoading: false,
                  error: res === null ? 'Loaded local fallback columns (API unavailable).' : null,
                }
              : g
          )
        );
      });
  }

  removeChartColumnGroup(widgetId: string): void {
    this._chartColumnGroups.update((groups) => groups.filter((g) => g.widgetId !== widgetId));
  }

  clearChartColumnGroups(): void {
    this._chartColumnGroups.set([]);
  }

  setWidgetColumnFilterValue(widgetId: string, col: DttFieldItem, rawValue: string): void {
    const val = rawValue.trim();
    if (!val || val.toLowerCase() === 'all') {
      const existing = (this._widgetFilterChips()[widgetId] ?? []).find(
        (c) => c.key === col.name
      );
      if (existing) {
        this.removeScopedChip('widget', existing.id, widgetId);
      }
      return;
    }
    this.addScopedChip('widget', col.name, val, widgetId, {
      fieldType: col.type,
      datasetId: col.datasetId,
      data: col.data,
    });
  }

  getWidgetColumnFilterValue(widgetId: string, key: string): string {
    return (this._widgetFilterChips()[widgetId] ?? []).find((c) => c.key === key)?.value ?? '';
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
