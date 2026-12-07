import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, EMPTY, filter, finalize, switchMap, tap } from 'rxjs';
import {
  AppModuleView,
  DTT_COLOR_PALETTES,
  DttFilterState,
  ColorPaletteId,
  getPaletteColors,
  LayoutNodeJson,
  LayoutProps,
  NodeChangeEvent,
  NodeType,
  SavedWorkspacePayload,
} from './dtt.model';
import { DashboardCatalogStore } from './dtt-catalog.store';
import { DatasetStore } from './dtt-dataset.store';
import { DEFAULT_FILTERS, FilterStore } from './dtt-filter.store';
import { NodeTreeStore } from './dtt-node-tree.store';
import { DEFAULT_SECTIONS } from './dtt-sample-data';

const STORAGE_KEY = 'angular21_superset_sections_v1';
const PALETTE_STORAGE_KEY = 'angular21_superset_palette_v1';

@Injectable({ providedIn: 'root' })
export class DttDashboardStore {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/dashboards';

  // Modular sub-stores
  readonly tree = inject(NodeTreeStore);
  readonly filterStore = inject(FilterStore);
  readonly datasetStore = inject(DatasetStore);
  readonly catalog = inject(DashboardCatalogStore);

  // UI state
  readonly activeDashboardId = signal<string | null>(null);
  readonly activeDashboardTitle = signal<string>('Untitled Dashboard');
  readonly isDraftDashboard = signal(false);
  readonly missingDashboardId = signal<string | null>(null);
  readonly activeModule = signal<AppModuleView>('dashboards');
  readonly selectedExploreDatasetId = signal<string>('ds-sales');
  readonly isEditMode = signal(false);
  readonly isPresentMode = signal(false);
  readonly isFilterPanelOpen = signal(true);
  readonly isChartModalOpen = signal(false);
  readonly theme = signal<'light' | 'dark'>(
    (typeof localStorage !== 'undefined' && localStorage.getItem('angular21_superset_theme') === 'dark')
      ? 'dark'
      : 'light'
  );
  readonly colorPalette = signal<ColorPaletteId>(
    (typeof localStorage !== 'undefined' &&
      DTT_COLOR_PALETTES.some((p) => p.id === localStorage.getItem(PALETTE_STORAGE_KEY))
      ? (localStorage.getItem(PALETTE_STORAGE_KEY) as ColorPaletteId)
      : 'superset')
  );

  // Delegated Signals (zero breaking changes for components)
  readonly sectionIds = this.tree.sectionIds;
  readonly activeSectionId = this.tree.activeSectionId;
  readonly selectedNodeId = this.tree.selectedNodeId;
  readonly selectedNode = this.tree.selectedNode;
  readonly tabs = this.tree.tabs;
  readonly activeRowIds = this.tree.activeRowIds;
  readonly canUndo = this.tree.canUndo;
  readonly canRedo = this.tree.canRedo;
  readonly hasWidgets = computed(() => this.hasAnyWidget(this.tree.exportToJson()));

  readonly datasets = this.datasetStore.datasets;
  readonly filters = this.filterStore.filters;
  readonly activeFilterCount = this.filterStore.activeFilterCount;
  readonly crossFilter = this.filterStore.crossFilter;
  readonly filteredRecords = this.filterStore.filteredRecords;
  readonly dashboardFilterChips = this.filterStore.dashboardFilterChips;
  readonly sectionFilterChips = this.filterStore.sectionFilterChips;
  readonly widgetFilterChips = this.filterStore.widgetFilterChips;
  readonly activeSectionFilterChips = this.filterStore.activeSectionFilterChips;
  readonly activeWidgetFiltersList = this.filterStore.activeWidgetFiltersList;

  private readonly _lastChange = signal<NodeChangeEvent | null>(null);
  readonly lastChange = this._lastChange.asReadonly();

  private readonly _isSaving = signal(false);
  private readonly _lastSavedAt = signal<string | null>(null);
  private readonly _saveError = signal<string | null>(null);
  readonly isSaving = this._isSaving.asReadonly();
  readonly lastSavedAt = this._lastSavedAt.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  constructor() {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', this.theme());
      this.applyPaletteCssVars(this.colorPalette());
    }
    toObservable(this._lastChange)
      .pipe(
        filter((e): e is NodeChangeEvent => e !== null),
        debounceTime(800),
        tap(() => {
          this._isSaving.set(true);
          this._saveError.set(null);
        }),
        switchMap(() => {
          const payload = this.getFullWorkspacePayload();
          const dashId = this.activeDashboardId();
          if (dashId && !this.canPersistDashboard(dashId, payload)) {
            this._isSaving.set(false);
            return EMPTY;
          }
          if (dashId) {
            this.catalog.saveDashboard(dashId, payload, this.activeDashboardTitle());
            this.isDraftDashboard.set(false);
          }
          return this.http.put<void>(dashId ? `${this.apiUrl}/${dashId}` : this.apiUrl, payload).pipe(
            tap(() => this._lastSavedAt.set(new Date().toLocaleTimeString())),
            catchError((err: HttpErrorResponse) => {
              this._saveError.set(err.error?.message || 'Auto-save failed.');
              return EMPTY;
            }),
            finalize(() => this._isSaving.set(false))
          );
        })
      )
      .subscribe();
  }

  // --- Save & Payload ---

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
    const payload = this.getFullWorkspacePayload();
    const dashId = this.activeDashboardId();
    if (dashId && !this.canPersistDashboard(dashId, payload)) {
      this._saveError.set('Add at least one chart or grid before saving.');
      return payload;
    }
    if (dashId) {
      this.catalog.saveDashboard(dashId, payload, this.activeDashboardTitle());
      this.isDraftDashboard.set(false);
    }
    this._isSaving.set(true);
    this._saveError.set(null);
    this.http
      .put<void>(dashId ? `${this.apiUrl}/${dashId}` : this.apiUrl, payload)
      .pipe(
        tap(() => this._lastSavedAt.set(new Date().toLocaleTimeString())),
        catchError((err: HttpErrorResponse) => {
          this._saveError.set(err.error?.message || 'Save failed.');
          return EMPTY;
        }),
        finalize(() => this._isSaving.set(false))
      )
      .subscribe();
    return payload;
  }

  startDraftDashboard(title?: string, explicitId?: string): string {
    const id = explicitId?.trim() || `dash-${crypto.randomUUID().slice(0, 8)}`;
    const cleanTitle = title?.trim() || `New Dashboard ${this.catalog.entries().length + 1}`;
    this.missingDashboardId.set(null);
    this.activeDashboardId.set(id);
    this.activeDashboardTitle.set(cleanTitle);
    this.isDraftDashboard.set(true);
    this.isEditMode.set(false);
    this.isPresentMode.set(false);
    this._lastSavedAt.set(null);
    this._saveError.set(null);
    this.initFromSections([], { ...DEFAULT_FILTERS });
    return id;
  }

  loadDashboardById(id: string | null): boolean {
    if (!id) {
      this.activeDashboardId.set(null);
      this.isDraftDashboard.set(false);
      this.missingDashboardId.set(null);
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
    this.activeDashboardId.set(entry.id);
    this.activeDashboardTitle.set(entry.title);
    this.initFromSections(entry.payload.sections ?? [], entry.payload.filters, entry.payload);
    return true;
  }

  private canPersistDashboard(dashId: string, payload: SavedWorkspacePayload): boolean {
    if (this.catalog.getById(dashId)) return true;
    return this.hasAnyWidget(payload.sections);
  }

  private hasAnyWidget(nodes: LayoutNodeJson[]): boolean {
    for (const n of nodes) {
      if (n.type === 'chart' || n.type === 'grid') return true;
      if (n.widgets?.length && this.hasAnyWidget(n.widgets)) return true;
    }
    return false;
  }

  toggleTheme() {
    const next = this.theme() === 'light' ? 'dark' : 'light';
    this.theme.set(next);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('angular21_superset_theme', next);
    }
  }

  setColorPalette(paletteId: ColorPaletteId) {
    this.colorPalette.set(paletteId);
    this.applyPaletteCssVars(paletteId);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PALETTE_STORAGE_KEY, paletteId);
    }
    this._lastChange.set({ action: 'update', nodeId: 'palette', parentId: null });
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

  toggleEditMode() {
    this.isEditMode.update((v) => !v);
    if (this.isEditMode()) {
      this.isPresentMode.set(false);
    } else {
      this.tree.selectedNodeId.set(null);
    }
  }

  togglePresentMode() {
    const next = !this.isPresentMode();
    this.isPresentMode.set(next);
    if (next) {
      this.isEditMode.set(false);
      this.isFilterPanelOpen.set(false);
    } else {
      this.isFilterPanelOpen.set(true);
    }
  }

  selectNodeForEdit(id: string | null) {
    this.tree.selectedNodeId.set(id);
  }

  // --- Generic Property Add / Update / Delete ---

  setNodeName(id: string, name: string) {
    if (this.tree.setNodeField(id, 'name', name)) {
      this._lastChange.set({ action: 'update', nodeId: id, parentId: null });
    }
  }

  setNodeValue(id: string, value: string) {
    if (this.tree.setNodeField(id, 'value', value)) {
      this._lastChange.set({ action: 'update', nodeId: id, parentId: null });
    }
  }

  updateLayoutProp(id: string, key: string, value: unknown) {
    if (this.tree.setLayoutProp(id, key, value)) {
      this._lastChange.set({ action: 'update', nodeId: id, parentId: null });
    }
  }

  deleteLayoutProp(id: string, key: string) {
    if (this.tree.deleteLayoutProp(id, key)) {
      this._lastChange.set({ action: 'update', nodeId: id, parentId: null });
    }
  }

  // --- Datasets & Filters ---

  saveVirtualDataset(name: string, sql: string, rows: Record<string, string | number>[]) {
    this.datasetStore.saveVirtualDataset(name, sql, rows);
  }

  toggleCrossFilter(dimension: string, value: string) {
    this.filterStore.toggleCrossFilter(dimension, value);
  }

  updateFilter<K extends keyof DttFilterState>(key: K, value: DttFilterState[K]) {
    this.filterStore.updateFilter(key, value);
    this._lastChange.set({ action: 'filter', nodeId: key, parentId: null });
  }

  resetFilters() {
    this.filterStore.resetAll();
    this._lastChange.set({ action: 'filter', nodeId: 'reset', parentId: null });
  }

  addScopedFilterChip(
    level: 'dashboard' | 'section' | 'widget',
    key: keyof DttFilterState,
    value: string,
    targetId?: string
  ) {
    this.filterStore.addScopedChip(level, key, value, targetId);
    this._lastChange.set({ action: 'filter', nodeId: targetId ?? level, parentId: null });
  }

  updateScopedFilterChipValue(
    level: 'dashboard' | 'section' | 'widget',
    chipId: string,
    nextValue: string,
    targetId?: string
  ) {
    this.filterStore.updateScopedChipValue(level, chipId, nextValue, targetId);
    this._lastChange.set({ action: 'filter', nodeId: chipId, parentId: null });
  }

  removeScopedFilterChip(level: 'dashboard' | 'section' | 'widget', chipId: string, targetId?: string) {
    this.filterStore.removeScopedChip(level, chipId, targetId);
    this._lastChange.set({ action: 'filter', nodeId: chipId, parentId: null });
  }

  getRecordsForWidget(widgetId?: string) {
    return this.filterStore.getRecordsForWidget(widgetId);
  }

  getDatasetRowsForWidget(datasetId?: string, widgetId?: string, metricOverride?: string) {
    return this.filterStore.getDatasetRowsForWidget(datasetId, widgetId, metricOverride);
  }

  // --- Section Tabs & Tree Operations ---

  initFromSections(
    sections: LayoutNodeJson[],
    filters?: DttFilterState,
    scoped?: Pick<SavedWorkspacePayload, 'colorPalette' | 'dashboardFilterChips' | 'sectionFilterChips' | 'widgetFilterChips'>
  ) {
    const list = sections;
    if (scoped?.colorPalette && DTT_COLOR_PALETTES.some((p) => p.id === scoped.colorPalette)) {
      this.colorPalette.set(scoped.colorPalette);
      this.applyPaletteCssVars(scoped.colorPalette);
    }
    this.tree.resetHistory();
    this.filterStore.setAll(
      filters,
      scoped?.dashboardFilterChips,
      scoped?.sectionFilterChips,
      scoped?.widgetFilterChips
    );
    this.tree.restoreSnapshot(list);
    this._lastChange.set(null);
  }

  resetToDefault() {
    localStorage.removeItem(STORAGE_KEY);
    this.initFromSections(structuredClone(DEFAULT_SECTIONS), { ...DEFAULT_FILTERS });
    const dashId = this.activeDashboardId();
    if (dashId) {
      this.catalog.saveDashboard(dashId, this.getFullWorkspacePayload(), this.activeDashboardTitle());
      this.isDraftDashboard.set(false);
    }
    this.isEditMode.set(false);
    this._lastSavedAt.set(null);
    this._saveError.set(null);
  }

  createSectionTab(title: string) {
    const secId = this.tree.createSection(title);
    this.activeModule.set('dashboards');
    this.isEditMode.set(true);
    this._lastChange.set({ action: 'section', nodeId: secId, parentId: null });
  }

  addSectionFromTemplate(template: LayoutNodeJson) {
    const secId = this.tree.addSectionFromTemplate(template);
    this.activeModule.set('dashboards');
    this.isEditMode.set(true);
    this._lastChange.set({ action: 'section', nodeId: secId, parentId: null });
  }

  renameSectionTab(sectionId: string, title: string) {
    const headerId = this.tree.renameSection(sectionId, title);
    if (headerId) {
      this._lastChange.set({ action: 'update', nodeId: headerId, parentId: sectionId });
    }
  }

  switchSectionTab(sectionId: string) {
    this.tree.setActiveSection(sectionId);
    this.filterStore.crossFilter.set(null);
  }

  deleteSectionTab(sectionId: string) {
    if (this.tree.deleteSection(sectionId)) {
      this._lastChange.set({ action: 'delete', nodeId: sectionId, parentId: null });
    }
  }

  reorderSectionTabs(orderedIds: string[]) {
    if (this.tree.reorderSections(orderedIds)) {
      this._lastChange.set({ action: 'section', nodeId: 'reorder', parentId: null });
    }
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
  ) {
    let colId: string;
    if (targetRowId === null) {
      const rowId = this.addNode(null, 'row', {}, targetIndex);
      colId = this.addNode(rowId, 'column', { columnWidth: 6 });
    } else {
      colId = this.addNode(targetRowId, 'column', { columnWidth: 4 }, targetIndex);
    }

    if (source.kind === 'palette') {
      this.addNode(colId, source.type, { ...source.layoutProps });
    } else {
      this.moveNode(source.nodeId, colId, 0);
    }
  }

  addChartToDashboard(type: 'chart' | 'grid', layoutProps: LayoutProps) {
    const firstRowId = this.activeRowIds()[0];
    if (!firstRowId) {
      const rowId = this.addNode(null, 'row', {});
      const colId = this.addNode(rowId, 'column', { columnWidth: 6 });
      this.addNode(colId, type, layoutProps);
      return;
    }
    const row = this.tree.getNodeSnapshot(firstRowId);
    const firstColId = row?.childIds[0];
    if (!firstColId) {
      const colId = this.addNode(firstRowId, 'column', { columnWidth: 6 });
      this.addNode(colId, type, layoutProps);
      return;
    }
    this.addNode(firstColId, type, layoutProps);
  }

  deleteNode(id: string) {
    const parentId = this.tree.deleteNode(id);
    this._lastChange.set({ action: 'delete', nodeId: id, parentId });
  }

  moveRowByOffset(rowId: string, delta: -1 | 1) {
    const secId = this.tree.moveRowByOffset(rowId, delta);
    if (secId) {
      this._lastChange.set({ action: 'move', nodeId: rowId, parentId: secId });
    }
  }

  moveNode(nodeId: string, targetParentId: string | null, targetIndex?: number) {
    const target = this.tree.moveNode(nodeId, targetParentId, targetIndex);
    if (target !== null) {
      this._lastChange.set({ action: 'move', nodeId, parentId: target });
    }
  }

  undo() {
    if (this.tree.undo()) {
      this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
    }
  }

  redo() {
    if (this.tree.redo()) {
      this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
    }
  }

  exportToJson(): LayoutNodeJson[] {
    return this.tree.exportToJson();
  }
}
