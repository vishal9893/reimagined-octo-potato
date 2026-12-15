import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { generateId } from '../dtt-core/dtt-utils/dtt-id-generator.util';
import { DttDashboardCatalogStore, DashboardVersionEntry } from './dtt-catalog.store';
import { DttChartStore } from './dtt-chart.store';
import { DttDatasetStore } from './dtt-dataset.store';
import { DEFAULT_FILTERS, DttFilterHistorySnapshot, DttFilterStore } from './dtt-filter.store';
import { DttNodeTreeStore } from './dtt-node-tree.store';
import { DttPersistenceStore, hasAnyWidgetInNodes } from './dtt-persistence.store';
import { DEFAULT_SECTIONS } from './dtt-sample-data';
import { DttSavedSectionTemplate, DttSectionLibraryStore } from './dtt-section-library.store';
import { DTT_STORAGE_KEYS } from './dtt-storage.config';
import { DttThemeStore } from './dtt-theme.store';
import {
  AppModuleView,
  ColorPaletteId,
  DEFAULT_COLUMN_SPAN,
  DragPayload,
  DttFieldItem,
  DttFilterScopeLevel,
  DttFilterState,
  DttWidgetChangeEvent,
  DttWidgetSummary,
  LayoutNodeJson,
  LayoutProps,
  NodeChangeEvent,
  NodeType,
  SavedWorkspacePayload,
  ScopedChipOptions,
} from './dtt.model';

/**
 * Facade orchestrating the modular DTT stores (`tree`, `filterStore`,
 * `datasetStore`, `catalog`, `themeStore`, `persistence`).
 */
@Injectable({ providedIn: 'root' })
export class DttDashboardStore {
  readonly tree = inject(DttNodeTreeStore);
  readonly filterStore = inject(DttFilterStore);
  readonly datasetStore = inject(DttDatasetStore);
  readonly catalog = inject(DttDashboardCatalogStore);
  readonly sectionLibrary = inject(DttSectionLibraryStore);
  readonly chartStore = inject(DttChartStore);
  readonly themeStore = inject(DttThemeStore);
  readonly persistence = inject(DttPersistenceStore);

  // Workspace UI state
  readonly activeDashboardId = signal<string | null>(null);
  readonly activeDashboardTitle = signal<string>('Untitled Dashboard');
  readonly isDraftDashboard = signal(false);
  readonly missingDashboardId = signal<string | null>(null);
  readonly activeModule = signal<AppModuleView>('dashboards');
  readonly selectedExploreDatasetId = signal<string>('ds-sales');
  readonly isEditMode = signal(false);
  readonly isPresentMode = signal(false);
  readonly isFullscreenMode = signal(false);
  readonly isFilterPanelOpen = signal(true);
  readonly isChartModalOpen = signal(false);
  readonly focusedWidgetId = signal<string | null>(null);
  readonly autoRefreshSec = signal<number>(0);
  private readonly destroyRef = inject(DestroyRef);
  private autoRefreshTimer: ReturnType<typeof setInterval> | null = null;
  private filterPanelBeforeEdit: boolean | null = null;

  // Delegated Signals
  readonly theme = this.themeStore.theme;
  readonly colorPalette = this.themeStore.colorPalette;
  readonly isSaving = this.persistence.isSaving;
  readonly lastSavedAt = this.persistence.lastSavedAt;
  readonly saveError = this.persistence.saveError;

  readonly sectionIds = this.tree.sectionIds;
  readonly activeSectionId = this.tree.activeSectionId;
  readonly selectedNodeId = this.tree.selectedNodeId;
  readonly selectedNode = this.tree.selectedNode;
  readonly tabs = this.tree.tabs;
  readonly activeRowIds = this.tree.activeRowIds;
  readonly canUndo = this.tree.canUndo;
  readonly canRedo = this.tree.canRedo;
  readonly savedSections = this.sectionLibrary.savedSections;
  readonly sectionTemplates = this.sectionLibrary.sectionTemplates;
  readonly chartItems = this.chartStore.chartItems;
  readonly hasWidgets = computed(() => hasAnyWidgetInNodes(this.tree.exportToJson()));
  readonly focusedWidgetNode = computed(() => {
    const id = this.focusedWidgetId();
    return id ? this.tree.selectNode(id)() ?? null : null;
  });
  readonly activeDashboardVersions = computed<DashboardVersionEntry[]>(() => {
    const dashId = this.activeDashboardId();
    return dashId ? this.catalog.getById(dashId)?.versions ?? [] : [];
  });

  readonly datasets = this.datasetStore.datasets;
  readonly fields = this.filterStore.activeChartFields;
  readonly activeChartCategories = this.filterStore.activeChartCategories;
  readonly activeChartFieldNames = this.filterStore.activeChartFieldNames;
  readonly activeChartFilterPresets = this.filterStore.activeChartFilterPresets;
  readonly chartColumnGroups = this.filterStore.chartColumnGroups;
  readonly chartGroupedFields = this.filterStore.chartGroupedFields;
  readonly filterDropError = this.filterStore.filterDropError;
  readonly isRefreshingData = this.datasetStore.isRefreshing;
  readonly lastRefreshedAt = this.datasetStore.lastRefreshedAt;
  readonly refreshError = this.datasetStore.refreshError;
  readonly filters = this.filterStore.filters;
  readonly filterDefinitions = this.filterStore.filterDefinitions;
  readonly filterPresets = this.filterStore.filterPresets;
  readonly activeFilterCount = this.filterStore.activeFilterCount;
  readonly crossFilter = this.filterStore.crossFilter;
  readonly dashboardFilterChips = this.filterStore.dashboardFilterChips;
  readonly sectionFilterChips = this.filterStore.sectionFilterChips;
  readonly widgetFilterChips = this.filterStore.widgetFilterChips;
  readonly activeSectionFilterChips = this.filterStore.activeSectionFilterChips;
  readonly activeWidgetFiltersList = this.filterStore.activeWidgetFiltersList;
  readonly widgetDrillStack = this.filterStore.widgetDrillStack;

  private readonly _lastChange = signal<NodeChangeEvent | null>(null);
  readonly widgetChangeEvent = signal<DttWidgetChangeEvent | null>(null);
  private previousWidgets = new Map<string, DttWidgetSummary>();

  constructor() {
    this.tree.registerHistoryAux(
      () => this.filterStore.exportHistorySnapshot(),
      (aux) => this.filterStore.restoreHistorySnapshot(aux as DttFilterHistorySnapshot)
    );
    this.destroyRef.onDestroy(() => {
      if (this.autoRefreshTimer) clearInterval(this.autoRefreshTimer);
    });
    this.persistence.bindAutoSave(this._lastChange, () => ({
      dashboardId: this.activeDashboardId(),
      dashboardTitle: this.activeDashboardTitle(),
      payload: this.getFullWorkspacePayload(),
      onPersisted: () => this.isDraftDashboard.set(false),
    }));
    effect(() => {
      const change = this._lastChange();
      if (!change) return;

      const currentList = untracked(() => this.tree.getAllWidgetSummaries());
      const currentMap = new Map(currentList.map((w) => [w.id, w]));

      const added: DttWidgetSummary[] = [];
      const removed: DttWidgetSummary[] = [];

      for (const [id, widget] of currentMap) {
        if (!this.previousWidgets.has(id)) added.push(widget);
      }
      for (const [id, widget] of this.previousWidgets) {
        if (!currentMap.has(id)) removed.push(widget);
      }

      this.previousWidgets = currentMap;

      if (added.length > 0 || removed.length > 0) {
        for (const w of added) {
          this.filterStore.loadChartColumnsFromApi(w);
        }
        if (added.length > 0 && change.action !== 'restore') {
          this.isFilterPanelOpen.set(true);
        }
        for (const w of removed) {
          this.filterStore.removeChartColumnGroup(w.id);
        }
        this.widgetChangeEvent.set({
          added,
          removed,
          action: change.action,
          timestamp: Date.now(),
        });
      }
    });
  }

  // --- Save & Dashboard Lifecycle ---

  getFullWorkspacePayload(): SavedWorkspacePayload {
    return {
      sections: this.tree.exportToJson(),
      filters: { ...this.filterStore.filters() },
      colorPalette: this.colorPalette(),
      dashboardFilterChips: this.filterStore.dashboardFilterChips(),
      sectionFilterChips: this.filterStore.sectionFilterChips(),
      widgetFilterChips: this.filterStore.widgetFilterChips(),
    };
  }

  saveNow(): SavedWorkspacePayload {
    return this.persistence.saveNow({
      dashboardId: this.activeDashboardId(),
      dashboardTitle: this.activeDashboardTitle(),
      payload: this.getFullWorkspacePayload(),
      onPersisted: () => this.isDraftDashboard.set(false),
    });
  }

  startDraftDashboard(title?: string, explicitId?: string): string {
    const id = explicitId?.trim() || generateId('dash');
    const cleanTitle = title?.trim() || `New Dashboard ${this.catalog.entries().length + 1}`;
    this.missingDashboardId.set(null);
    this.activeDashboardId.set(id);
    this.activeDashboardTitle.set(cleanTitle);
    this.isDraftDashboard.set(true);
    this.isEditMode.set(true);
    this.isFilterPanelOpen.set(true);
    this.filterPanelBeforeEdit = null;
    this.isPresentMode.set(false);
    this.exitFullscreenMode();
    this.persistence.clearStatus();
    this.initFromSections([], { ...DEFAULT_FILTERS });
    return id;
  }

  loadDashboardById(id: string | null): boolean {
    if (!id) {
      this.activeDashboardId.set(null);
      this.isDraftDashboard.set(false);
      this.missingDashboardId.set(null);
      this.exitFullscreenMode();
      return false;
    }
    if (this.isDraftDashboard() && this.activeDashboardId() === id && !this.catalog.getById(id)) {
      this.missingDashboardId.set(null);
      return true;
    }
    const entry = this.catalog.getById(id);
    if (!entry) {
      this.activeDashboardId.set(null);
      this.isDraftDashboard.set(false);
      this.missingDashboardId.set(id);
      return false;
    }
    this.missingDashboardId.set(null);
    this.isDraftDashboard.set(false);
    this.filterPanelBeforeEdit = null;
    this.activeDashboardId.set(entry.id);
    this.activeDashboardTitle.set(entry.title);
    this.initFromSections(entry.payload.sections ?? [], entry.payload.filters, entry.payload);
    return true;
  }

  renameActiveDashboard(title: string): void {
    const clean = title.trim();
    const id = this.activeDashboardId();
    if (!clean || !id) return;
    this.activeDashboardTitle.set(clean);
    if (!this.isDraftDashboard()) {
      this.catalog.renameDashboard(id, clean);
    }
  }

  // --- Theme & Modes ---

  toggleTheme(): void {
    this.themeStore.toggleTheme();
  }

  setColorPalette(paletteId: ColorPaletteId): void {
    this.themeStore.setColorPalette(paletteId);
    this._lastChange.set({ action: 'update', nodeId: 'palette', parentId: null });
  }

  toggleEditMode(): void {
    this.isEditMode.update((v) => !v);
    if (this.isEditMode()) {
      this.isPresentMode.set(false);
      this.exitFullscreenMode();
      this.filterPanelBeforeEdit = this.isFilterPanelOpen();
      this.isFilterPanelOpen.set(false);
    } else {
      this.tree.selectedNodeId.set(null);
      if (this.filterPanelBeforeEdit !== null) {
        this.isFilterPanelOpen.set(this.filterPanelBeforeEdit);
        this.filterPanelBeforeEdit = null;
      }
    }
  }

  togglePresentMode(): void {
    const next = !this.isPresentMode();
    this.isPresentMode.set(next);
    if (next) {
      this.isEditMode.set(false);
      this.isFilterPanelOpen.set(false);
    } else {
      this.isFilterPanelOpen.set(true);
    }
  }

  enterFullscreenMode(): void {
    this.isFullscreenMode.set(true);
    this.isEditMode.set(false);
    this.isPresentMode.set(false);
    this.isFilterPanelOpen.set(false);
    this.tree.selectedNodeId.set(null);
    if (typeof document !== 'undefined' && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => undefined);
    }
  }

  exitFullscreenMode(): void {
    this.isFullscreenMode.set(false);
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => undefined);
    }
  }

  toggleFullscreenMode(): void {
    if (this.isFullscreenMode()) {
      this.exitFullscreenMode();
    } else {
      this.enterFullscreenMode();
    }
  }

  selectNodeForEdit(id: string | null): void {
    this.tree.selectedNodeId.set(id);
  }

  openWidgetFocus(id: string): void {
    this.focusedWidgetId.set(id);
  }

  closeWidgetFocus(): void {
    this.focusedWidgetId.set(null);
  }

  setAutoRefresh(seconds: number): void {
    const sec = Math.max(0, Number(seconds) || 0);
    this.autoRefreshSec.set(sec);
    if (this.autoRefreshTimer) {
      clearInterval(this.autoRefreshTimer);
      this.autoRefreshTimer = null;
    }
    if (sec > 0 && typeof window !== 'undefined') {
      this.autoRefreshTimer = setInterval(() => this.refreshDashboardData(), sec * 1000);
    }
  }

  saveVersionSnapshot(label?: string): DashboardVersionEntry | null {
    const dashId = this.activeDashboardId();
    if (!dashId) return null;
    return this.catalog.saveVersion(dashId, this.getFullWorkspacePayload(), label);
  }

  restoreVersionSnapshot(versionId: string): boolean {
    const dashId = this.activeDashboardId();
    const version = this.activeDashboardVersions().find((v) => v.versionId === versionId);
    if (!dashId || !version) return false;
    this.initFromSections(
      structuredClone(version.payload.sections ?? []),
      version.payload.filters,
      version.payload
    );
    this.catalog.saveDashboard(dashId, this.getFullWorkspacePayload(), this.activeDashboardTitle());
    return true;
  }

  deleteVersionSnapshot(versionId: string): void {
    const dashId = this.activeDashboardId();
    if (dashId) this.catalog.deleteVersion(dashId, versionId);
  }

  // --- Unified Property Mutation ---

  updateLayoutProp(id: string, key: string, value: unknown): void {
    if (this.tree.setLayoutProp(id, key, value)) {
      this._lastChange.set({ action: 'update', nodeId: id, parentId: null });
    }
  }

  // --- Datasets & Filters ---

  refreshDashboardData(): void {
    this.datasetStore.refreshAllDatasets(this.tree.getAllWidgetRefs());
  }

  refreshWidgetData(widgetId: string, datasetId?: string): void {
    this.datasetStore.refreshWidgetData(widgetId, datasetId);
  }

  isWidgetRefreshing(widgetId: string): boolean {
    return this.datasetStore.isWidgetRefreshing(widgetId);
  }

  getWidgetRefreshedAt(widgetId: string): string | null {
    return this.datasetStore.widgetRefreshedAt()[widgetId] ?? null;
  }

  clearRefreshError(): void {
    this.datasetStore.clearRefreshError();
  }

  saveVirtualDataset(name: string, sql: string, rows: Record<string, string | number>[]): void {
    this.datasetStore.saveVirtualDataset(name, sql, rows);
  }

  toggleCrossFilter(dimension: string, value: string): void {
    this.runWithFilterHistory(
      () => this.filterStore.toggleCrossFilter(dimension, value),
      () => this._lastChange.set({ action: 'filter', nodeId: dimension, parentId: null })
    );
  }

  updateFilter<K extends keyof DttFilterState>(key: K, value: DttFilterState[K]): void {
    this.runWithFilterHistory(
      () => this.filterStore.updateFilter(key, value),
      () => this._lastChange.set({ action: 'filter', nodeId: key, parentId: null })
    );
  }

  resetFilters(): void {
    this.runWithFilterHistory(
      () => this.filterStore.resetAll(),
      () => this._lastChange.set({ action: 'filter', nodeId: 'reset', parentId: null })
    );
  }

  clearFilterDropError(): void {
    this.filterStore.clearFilterDropError();
  }

  isFilterPayloadCompatibleWithWidget(
    widgetId: string,
    payload: DragPayload | null | undefined
  ): boolean {
    return this.filterStore.isPayloadCompatibleWithWidget(widgetId, payload);
  }

  addScopedFilterChip(
    level: DttFilterScopeLevel,
    key: string,
    value: string,
    targetId?: string,
    options?: ScopedChipOptions
  ): boolean {
    return this.runWithFilterHistory(
      () => this.filterStore.addScopedChip(level, key, value, targetId, options),
      (ok) => {
        if (ok) {
          this._lastChange.set({ action: 'filter', nodeId: targetId ?? level, parentId: null });
        }
      }
    );
  }

  applyDroppedFilter(level: DttFilterScopeLevel, payload: DragPayload, targetId?: string): boolean {
    return this.runWithFilterHistory(
      () => this.filterStore.applyFilterDragPayload(level, payload, targetId),
      (ok) => {
        if (ok) {
          this._lastChange.set({ action: 'filter', nodeId: targetId ?? level, parentId: null });
        }
      }
    );
  }

  sampleValuesForField(fieldName: string): string[] {
    return this.datasetStore.sampleValuesForField(fieldName);
  }

  setWidgetColumnFilterValue(widgetId: string, col: DttFieldItem, value: string): void {
    this.runWithFilterHistory(
      () => this.filterStore.setWidgetColumnFilterValue(widgetId, col, value),
      () => this._lastChange.set({ action: 'filter', nodeId: widgetId, parentId: null })
    );
  }

  getWidgetColumnFilterValue(widgetId: string, key: string): string {
    return this.filterStore.getWidgetColumnFilterValue(widgetId, key);
  }

  updateScopedFilterChipValue(
    level: DttFilterScopeLevel,
    chipId: string,
    nextValue: string,
    targetId?: string
  ): void {
    this.runWithFilterHistory(
      () => this.filterStore.updateScopedChipValue(level, chipId, nextValue, targetId),
      () => this._lastChange.set({ action: 'filter', nodeId: chipId, parentId: null })
    );
  }

  removeScopedFilterChip(level: DttFilterScopeLevel, chipId: string, targetId?: string): void {
    this.runWithFilterHistory(
      () => this.filterStore.removeScopedChip(level, chipId, targetId),
      () => this._lastChange.set({ action: 'filter', nodeId: chipId, parentId: null })
    );
  }

  getDatasetRowsForWidget(datasetId?: string, widgetId?: string, metricOverride?: string) {
    return this.filterStore.getDatasetRowsForWidget(datasetId, widgetId, metricOverride);
  }

  getWidgetDrillSteps(widgetId: string) {
    return this.filterStore.getWidgetDrillSteps(widgetId);
  }

  pushWidgetDrill(widgetId: string, dimension: string, value: string): void {
    this.runWithFilterHistory(
      () => this.filterStore.pushWidgetDrill(widgetId, dimension, value),
      () => this._lastChange.set({ action: 'filter', nodeId: widgetId, parentId: null })
    );
  }

  popWidgetDrillTo(widgetId: string, stepIndex: number): void {
    this.runWithFilterHistory(
      () => this.filterStore.popWidgetDrillTo(widgetId, stepIndex),
      () => this._lastChange.set({ action: 'filter', nodeId: widgetId, parentId: null })
    );
  }

  private runWithFilterHistory<T>(mutate: () => T, onChanged?: (result: T) => void): T {
    const beforeSnapshot = this.tree.captureSnapshot();
    const beforeSerialized = JSON.stringify(beforeSnapshot.aux);
    const result = mutate();
    const afterSerialized = JSON.stringify(this.filterStore.exportHistorySnapshot());
    if (beforeSerialized !== afterSerialized) {
      this.tree.pushUndoSnapshot(beforeSnapshot);
      onChanged?.(result);
    }
    return result;
  }

  // --- Section Tabs & Tree Operations ---

  loadSectionsWithHistory(sections: LayoutNodeJson[], filters?: DttFilterState): void {
    if (filters) {
      this.filterStore.setAll(filters);
    }
    this.tree.replaceSectionsWithHistory(sections);
    this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
  }

  initFromSections(
    sections: LayoutNodeJson[],
    filters?: DttFilterState,
    scoped?: Pick<SavedWorkspacePayload, 'colorPalette' | 'dashboardFilterChips' | 'sectionFilterChips' | 'widgetFilterChips'>
  ): void {
    this.themeStore.applyWorkspacePalette(scoped?.colorPalette);
    this.tree.resetHistory();
    this.filterStore.setAll(
      filters,
      scoped?.dashboardFilterChips,
      scoped?.sectionFilterChips,
      scoped?.widgetFilterChips
    );
    this.tree.restoreSnapshot(sections);
    this.filterStore.clearChartColumnGroups();
    this.filterStore.clearFilterDropError();
    const initialWidgets = this.tree.getAllWidgetSummaries();
    for (const w of initialWidgets) {
      this.filterStore.loadChartColumnsFromApi(w);
    }
    this.previousWidgets = new Map(initialWidgets.map((w) => [w.id, w]));
    this.widgetChangeEvent.set(null);
    this._lastChange.set(null);
  }

  resetToDefault(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(DTT_STORAGE_KEYS.sections);
    }
    this.initFromSections(structuredClone(DEFAULT_SECTIONS), { ...DEFAULT_FILTERS });
    const dashId = this.activeDashboardId();
    if (dashId) {
      this.catalog.saveDashboard(dashId, this.getFullWorkspacePayload(), this.activeDashboardTitle());
      this.isDraftDashboard.set(false);
    }
    this.isEditMode.set(false);
    this.persistence.clearStatus();
  }

  createSectionTab(title: string): void {
    const secId = this.tree.createSection(title);
    this.activeModule.set('dashboards');
    this.isEditMode.set(true);
    this._lastChange.set({ action: 'section', nodeId: secId, parentId: null });
  }

  addSectionFromTemplate(template: LayoutNodeJson): void {
    const secId = this.tree.addSectionFromTemplate(template);
    this.activeModule.set('dashboards');
    this.isEditMode.set(true);
    this._lastChange.set({ action: 'section', nodeId: secId, parentId: null });
  }

  renameSectionTab(sectionId: string, title: string): void {
    const headerId = this.tree.renameSection(sectionId, title);
    if (headerId) {
      this._lastChange.set({ action: 'update', nodeId: headerId, parentId: sectionId });
    }
  }

  switchSectionTab(sectionId: string): void {
    this.tree.setActiveSection(sectionId);
    this.filterStore.crossFilter.set(null);
  }

  deleteSectionTab(sectionId: string): void {
    if (this.tree.deleteSection(sectionId)) {
      this._lastChange.set({ action: 'delete', nodeId: sectionId, parentId: null });
    }
  }

  reorderSectionTabs(orderedIds: string[]): void {
    if (this.tree.reorderSections(orderedIds)) {
      this._lastChange.set({ action: 'section', nodeId: 'reorder', parentId: null });
    }
  }

  saveSectionAsTemplate(
    sectionId?: string,
    customName?: string,
    description?: string
  ): DttSavedSectionTemplate | null {
    const targetId = sectionId || this.activeSectionId();
    if (!targetId) return null;
    const sectionJson = this.tree.exportSectionJson(targetId);
    if (!sectionJson) return null;
    return this.sectionLibrary.saveSection(customName ?? '', sectionJson, description);
  }

  cloneSectionTab(sectionId?: string): string | null {
    const targetId = sectionId || this.activeSectionId();
    if (!targetId) return null;
    const clonedId = this.tree.cloneSection(targetId);
    if (clonedId) {
      this.activeModule.set('dashboards');
      this._lastChange.set({ action: 'section', nodeId: clonedId, parentId: null });
    }
    return clonedId;
  }

  selectNode(id: string) {
    return this.tree.selectNode(id);
  }

  addNode(parentId: string | null, type: NodeType, layoutProps: LayoutProps = {}, index?: number): string {
    const id = this.tree.addNode(parentId, type, layoutProps, index);
    this._lastChange.set({ action: 'add', nodeId: id, parentId });
    return id;
  }

  dropWidgetAnywhere(
    source:
      | { kind: 'palette'; type: 'chart' | 'grid'; layoutProps: LayoutProps }
      | { kind: 'canvas'; nodeId: string },
    targetRowId: string | null,
    targetIndex?: number
  ): void {
    this.tree.runTransaction(() => {
      let colId: string;
      if (targetRowId === null) {
        const rowId = this.addNode(null, 'row', {}, targetIndex);
        colId = this.addNode(rowId, 'column', { columnWidth: DEFAULT_COLUMN_SPAN });
      } else {
        const width =
          source.kind === 'palette' && source.layoutProps.columnWidth
            ? Number(source.layoutProps.columnWidth)
            : 4;
        colId = this.addNode(targetRowId, 'column', { columnWidth: width }, targetIndex);
      }

      if (source.kind === 'palette') {
        this.addNode(colId, source.type, { ...source.layoutProps });
      } else {
        this.moveNode(source.nodeId, colId, 0);
      }

      if (targetRowId !== null) {
        this.tree.rebalanceRowColumns(targetRowId);
      }
    });
  }

  dropColumnAsNewRow(
    source: { kind: 'palette'; layoutProps: LayoutProps } | { kind: 'canvas'; nodeId: string },
    targetIndex?: number
  ): void {
    this.tree.runTransaction(() => {
      const rowId = this.addNode(null, 'row', {}, targetIndex);
      if (source.kind === 'palette') {
        this.addNode(rowId, 'column', { ...source.layoutProps });
      } else {
        this.moveNode(source.nodeId, rowId, 0);
      }
    });
  }

  addChartToDashboard(type: 'chart' | 'grid', layoutProps: LayoutProps): void {
    this.tree.runTransaction(() => {
      const firstRowId = this.activeRowIds()[0];
      if (!firstRowId) {
        const rowId = this.addNode(null, 'row', {});
        const colId = this.addNode(rowId, 'column', { columnWidth: DEFAULT_COLUMN_SPAN });
        this.addNode(colId, type, layoutProps);
        return;
      }
      const row = this.tree.getNodeSnapshot(firstRowId);
      const firstColId = row?.childIds[0];
      if (!firstColId) {
        const colId = this.addNode(firstRowId, 'column', { columnWidth: DEFAULT_COLUMN_SPAN });
        this.addNode(colId, type, layoutProps);
        return;
      }
      this.addNode(firstColId, type, layoutProps);
    });
  }

  cloneNode(id: string): string | null {
    const res = this.tree.cloneNode(id);
    if (!res) return null;
    this._lastChange.set({ action: 'add', nodeId: res.clonedId, parentId: res.parentId });
    return res.clonedId;
  }

  deleteNode(id: string): void {
    const parentId = this.tree.deleteNode(id);
    this.datasetStore.clearWidgetData(id);
    this._lastChange.set({ action: 'delete', nodeId: id, parentId });
  }

  moveRowByOffset(rowId: string, delta: -1 | 1): void {
    const secId = this.tree.moveRowByOffset(rowId, delta);
    if (secId) {
      this._lastChange.set({ action: 'move', nodeId: rowId, parentId: secId });
    }
  }

  moveNode(nodeId: string, targetParentId: string | null, targetIndex?: number): void {
    const target = this.tree.moveNode(nodeId, targetParentId, targetIndex);
    if (target !== null) {
      this._lastChange.set({ action: 'move', nodeId, parentId: target });
    }
  }

  undo(): void {
    if (this.tree.undo()) {
      const focusedId = this.focusedWidgetId();
      if (focusedId && !this.tree.getNodeSnapshot(focusedId)) {
        this.focusedWidgetId.set(null);
      }
      this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
    }
  }

  redo(): void {
    if (this.tree.redo()) {
      const focusedId = this.focusedWidgetId();
      if (focusedId && !this.tree.getNodeSnapshot(focusedId)) {
        this.focusedWidgetId.set(null);
      }
      this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
    }
  }
}
