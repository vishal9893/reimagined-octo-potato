import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, Signal, WritableSignal, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, EMPTY, filter, finalize, switchMap, tap } from 'rxjs';
import {
  AppModuleView,
  BiDashboard,
  BiDataset,
  BiFilterState,
  DragPayload,
  FlatNode,
  LayoutNodeJson,
  NodeChangeEvent,
  NodeType,
} from './bi.model';
import { DEFAULT_DASHBOARDS, SAMPLE_SALES_DATA } from './sample-bi-data';

const MAX_HISTORY = 50;

@Injectable({ providedIn: 'root' })
export class BiDashboardStore {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/dashboards';

  // Top-level Superset module navigation
  readonly activeModule = signal<AppModuleView>('dashboards');

  // Superset-style UI state
  readonly isEditMode = signal(false);
  readonly isFilterPanelOpen = signal(true);
  readonly isChartModalOpen = signal(false);
  readonly draggingPayload = signal<DragPayload | null>(null);

  // Dashboards list
  private readonly _dashboards = signal<BiDashboard[]>(DEFAULT_DASHBOARDS);
  private readonly _activeDashboardId = signal<string>(DEFAULT_DASHBOARDS[0].id);
  readonly dashboards = this._dashboards.asReadonly();
  readonly activeDashboardId = this._activeDashboardId.asReadonly();
  readonly activeDashboard = computed(
    () => this._dashboards().find((d) => d.id === this._activeDashboardId()) ?? null
  );

  // Physical & Virtual Datasets (for Datasets & SQL Lab)
  private readonly _datasets = signal<BiDataset[]>([
    {
      id: 'ds-sales',
      name: 'sales_records',
      kind: 'physical',
      columns: [
        { name: 'id', type: 'string' },
        { name: 'month', type: 'string' },
        { name: 'daysAgo', type: 'number' },
        { name: 'region', type: 'string' },
        { name: 'category', type: 'string' },
        { name: 'revenue', type: 'number' },
        { name: 'orders', type: 'number' },
        { name: 'growthPct', type: 'number' },
      ],
      rows: SAMPLE_SALES_DATA.map((r) => ({ ...r })),
    },
  ]);
  readonly datasets = this._datasets.asReadonly();

  // Native Filters + Cross-Filter
  private readonly _filters = signal<BiFilterState>({ ...DEFAULT_DASHBOARDS[0].filters });
  readonly filters = this._filters.asReadonly();
  readonly crossFilter = signal<{ dimension: 'region' | 'category'; value: string } | null>(null);
  private readonly rawRecords = signal(SAMPLE_SALES_DATA);

  readonly filteredRecords = computed(() => {
    const f = this._filters();
    const cf = this.crossFilter();
    const query = f.search.trim().toLowerCase();
    const maxDays =
      f.dateRange === '7d' ? 7 : f.dateRange === '30d' ? 30 : f.dateRange === '90d' ? 90 : Infinity;

    return this.rawRecords().filter((r) => {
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

  // Normalized tree
  private readonly _rootIds = signal<string[]>([]);
  readonly rootIds = this._rootIds.asReadonly();
  private readonly nodeMap = new Map<string, WritableSignal<FlatNode | undefined>>();

  private readonly _lastChange = signal<NodeChangeEvent | null>(null);
  readonly lastChange = this._lastChange.asReadonly();

  private readonly _undoStack = signal<LayoutNodeJson[][]>([]);
  private readonly _redoStack = signal<LayoutNodeJson[][]>([]);
  readonly canUndo = computed(() => this._undoStack().length > 0);
  readonly canRedo = computed(() => this._redoStack().length > 0);

  private readonly _isSaving = signal(false);
  private readonly _lastSavedAt = signal<string | null>(null);
  private readonly _saveError = signal<string | null>(null);
  readonly isSaving = this._isSaving.asReadonly();
  readonly lastSavedAt = this._lastSavedAt.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  constructor() {
    toObservable(this._lastChange)
      .pipe(
        filter((e): e is NodeChangeEvent => e !== null),
        debounceTime(800),
        tap(() => {
          this.syncActiveDashboardSnapshot();
          this._isSaving.set(true);
          this._saveError.set(null);
        }),
        switchMap(() =>
          this.http.put<void>(this.apiUrl, this._dashboards()).pipe(
            tap(() => this._lastSavedAt.set(new Date().toLocaleTimeString())),
            catchError((err: HttpErrorResponse) => {
              this._saveError.set(err.error?.message || 'Auto-save failed.');
              return EMPTY;
            }),
            finalize(() => this._isSaving.set(false))
          )
        )
      )
      .subscribe();
  }

  toggleEditMode() {
    this.isEditMode.update((v) => !v);
  }

  toggleCrossFilter(dimension: 'region' | 'category', value: string) {
    const current = this.crossFilter();
    if (current && current.dimension === dimension && current.value === value) {
      this.crossFilter.set(null);
    } else {
      this.crossFilter.set({ dimension, value });
    }
  }

  saveVirtualDataset(name: string, sql: string, rows: Record<string, string | number>[]) {
    const cols = rows.length
      ? Object.keys(rows[0]).map((k) => ({
          name: k,
          type: (typeof rows[0][k] === 'number' ? 'number' : 'string') as 'string' | 'number',
        }))
      : [];
    this._datasets.update((list) => [
      ...list,
      {
        id: crypto.randomUUID(),
        name: name.trim() || `virtual_dataset_${list.length + 1}`,
        kind: 'virtual',
        sql,
        columns: cols,
        rows,
      },
    ]);
  }

  resetToDefault() {
    localStorage.removeItem('angular21_superset_bi_v1');
    this.initFromDashboards(structuredClone(DEFAULT_DASHBOARDS));
    this.isEditMode.set(false);
    this._lastSavedAt.set(null);
    this._saveError.set(null);
  }

  initFromDashboards(dashboards: BiDashboard[]) {
    const list = dashboards.length ? dashboards : DEFAULT_DASHBOARDS;
    this._dashboards.set(list);
    this.switchDashboard(list[0].id, false);
  }

  createDashboard(name: string) {
    this.syncActiveDashboardSnapshot();
    const id = crypto.randomUUID();
    const newDash: BiDashboard = {
      id,
      name: name.trim() || `Dashboard ${this._dashboards().length + 1}`,
      published: false,
      filters: { dateRange: 'all', region: 'all', category: 'all', search: '' },
      layout: [
        {
          type: 'row',
          props: { label: 'Row 1' },
          widgets: [
            { type: 'column', props: { label: 'Column 1', colSpan: 6 }, widgets: [] },
            { type: 'column', props: { label: 'Column 2', colSpan: 6 }, widgets: [] },
          ],
        },
      ],
    };
    this._dashboards.update((list) => [...list, newDash]);
    this.switchDashboard(id, true);
    this.activeModule.set('dashboards');
    this.isEditMode.set(true);
  }

  renameActiveDashboard(name: string) {
    const clean = name.trim();
    if (!clean) return;
    const activeId = this._activeDashboardId();
    this._dashboards.update((list) =>
      list.map((d) => (d.id === activeId ? { ...d, name: clean } : d))
    );
    this._lastChange.set({ action: 'dashboard', nodeId: activeId, parentId: null });
  }

  switchDashboard(id: string, emitSave = true) {
    if (this._activeDashboardId() !== id) {
      this.syncActiveDashboardSnapshot();
    }
    const target = this._dashboards().find((d) => d.id === id);
    if (!target) return;

    this._activeDashboardId.set(id);
    this._filters.set({ ...target.filters });
    this.crossFilter.set(null);
    this._undoStack.set([]);
    this._redoStack.set([]);
    this.restoreSnapshot(target.layout);

    this._lastChange.set(
      emitSave ? { action: 'dashboard', nodeId: id, parentId: null } : null
    );
  }

  deleteDashboard(id: string) {
    if (this._dashboards().length <= 1) return;
    const remaining = this._dashboards().filter((d) => d.id !== id);
    this._dashboards.set(remaining);
    if (this._activeDashboardId() === id) {
      this.switchDashboard(remaining[0].id, true);
    } else {
      this._lastChange.set({ action: 'dashboard', nodeId: id, parentId: null });
    }
  }

  updateFilter<K extends keyof BiFilterState>(key: K, value: BiFilterState[K]) {
    this._filters.update((f) => ({ ...f, [key]: value }));
    this._lastChange.set({ action: 'filter', nodeId: key, parentId: null });
  }

  resetFilters() {
    this._filters.set({ dateRange: 'all', region: 'all', category: 'all', search: '' });
    this.crossFilter.set(null);
    this._lastChange.set({ action: 'filter', nodeId: 'reset', parentId: null });
  }

  selectNode(id: string): Signal<FlatNode | undefined> {
    return this.getOrCreateSignal(id).asReadonly();
  }

  addNode(
    parentId: string | null,
    type: NodeType,
    props: Record<string, unknown> = {},
    index?: number
  ): string {
    this.recordHistory();
    const id = crypto.randomUUID();
    this.getOrCreateSignal(id).set({ id, type, parentId, props, childIds: [] });

    if (parentId === null) {
      this._rootIds.update((ids) => this.insertAt(ids, id, index));
    } else {
      this.getOrCreateSignal(parentId).update((p) =>
        p ? { ...p, childIds: this.insertAt(p.childIds, id, index) } : p
      );
    }

    this._lastChange.set({ action: 'add', nodeId: id, parentId });
    return id;
  }

  dropWidgetAnywhere(
    source: { kind: 'palette'; props: Record<string, unknown> } | { kind: 'canvas'; nodeId: string },
    targetRowId: string | null,
    targetIndex?: number
  ) {
    let colId: string;
    if (targetRowId === null) {
      const rowId = this.addNode(null, 'row', { label: 'New Row' }, targetIndex);
      colId = this.addNode(rowId, 'column', { label: 'Column', colSpan: 6 });
    } else {
      colId = this.addNode(targetRowId, 'column', { label: 'Column', colSpan: 4 }, targetIndex);
    }

    if (source.kind === 'palette') {
      this.addNode(colId, 'widget', { ...source.props });
    } else {
      this.moveNode(source.nodeId, colId, 0);
    }
  }

  addChartToDashboard(props: Record<string, unknown>) {
    const firstRowId = this._rootIds()[0];
    if (!firstRowId) {
      const rowId = this.addNode(null, 'row', { label: 'Row 1' });
      const colId = this.addNode(rowId, 'column', { label: 'Column 1', colSpan: 6 });
      this.addNode(colId, 'widget', props);
      return;
    }
    const row = this.getOrCreateSignal(firstRowId)();
    const firstColId = row?.childIds[0];
    if (!firstColId) {
      const colId = this.addNode(firstRowId, 'column', { label: 'Column 1', colSpan: 6 });
      this.addNode(colId, 'widget', props);
      return;
    }
    this.addNode(firstColId, 'widget', props);
  }

  deleteNode(id: string) {
    const node = this.getOrCreateSignal(id)();
    if (!node) return;
    this.recordHistory();

    if (node.parentId === null) {
      this._rootIds.update((ids) => ids.filter((rid) => rid !== id));
    } else {
      this.getOrCreateSignal(node.parentId).update((p) =>
        p ? { ...p, childIds: p.childIds.filter((cid) => cid !== id) } : p
      );
    }

    this.removeSubtree(id);
    this._lastChange.set({ action: 'delete', nodeId: id, parentId: node.parentId });
  }

  updateNodeProp(id: string, key: string, value: unknown) {
    const nodeSig = this.getOrCreateSignal(id);
    const current = nodeSig();
    if (!current) return;
    this.recordHistory();

    nodeSig.set({ ...current, props: { ...current.props, [key]: value } });
    this._lastChange.set({ action: 'update', nodeId: id, parentId: current.parentId });
  }

  moveRowByOffset(rowId: string, delta: -1 | 1) {
    const ids = this._rootIds();
    const idx = ids.indexOf(rowId);
    if (idx === -1) return;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= ids.length) return;
    this.recordHistory();
    const copy = [...ids];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    this._rootIds.set(copy);
    this._lastChange.set({ action: 'move', nodeId: rowId, parentId: null });
  }

  moveNode(nodeId: string, targetParentId: string | null, targetIndex?: number) {
    const nodeSig = this.nodeMap.get(nodeId);
    const node = nodeSig?.();
    if (!node) return;
    if (
      targetParentId !== null &&
      (targetParentId === nodeId || this.isDescendant(nodeId, targetParentId))
    ) {
      return;
    }

    this.recordHistory();
    const sourceParentId = node.parentId;

    if (sourceParentId === targetParentId) {
      const reorder = (ids: string[]) => {
        const oldIndex = ids.indexOf(nodeId);
        const adjusted =
          targetIndex !== undefined && oldIndex !== -1 && oldIndex < targetIndex
            ? targetIndex - 1
            : targetIndex;
        return this.insertAt(ids.filter((id) => id !== nodeId), nodeId, adjusted);
      };
      if (sourceParentId === null) {
        this._rootIds.update(reorder);
      } else {
        this.getOrCreateSignal(sourceParentId).update((p) =>
          p ? { ...p, childIds: reorder(p.childIds) } : p
        );
      }
    } else {
      if (sourceParentId === null) {
        this._rootIds.update((ids) => ids.filter((id) => id !== nodeId));
      } else {
        this.getOrCreateSignal(sourceParentId).update((p) =>
          p ? { ...p, childIds: p.childIds.filter((id) => id !== nodeId) } : p
        );
      }
      if (targetParentId === null) {
        this._rootIds.update((ids) => this.insertAt(ids, nodeId, targetIndex));
      } else {
        this.getOrCreateSignal(targetParentId).update((p) =>
          p ? { ...p, childIds: this.insertAt(p.childIds, nodeId, targetIndex) } : p
        );
      }
      nodeSig!.set({ ...node, parentId: targetParentId });
    }

    this._lastChange.set({ action: 'move', nodeId, parentId: targetParentId });
  }

  undo() {
    const stack = this._undoStack();
    if (!stack.length) return;
    const prev = stack[stack.length - 1];
    this._undoStack.set(stack.slice(0, -1));
    this._redoStack.update((r) => [...r, this.exportToJson()]);
    this.restoreSnapshot(prev);
    this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
  }

  redo() {
    const stack = this._redoStack();
    if (!stack.length) return;
    const next = stack[stack.length - 1];
    this._redoStack.set(stack.slice(0, -1));
    this._undoStack.update((u) => [...u, this.exportToJson()]);
    this.restoreSnapshot(next);
    this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
  }

  exportToJson(): LayoutNodeJson[] {
    const build = (id: string): LayoutNodeJson | null => {
      const node = this.getOrCreateSignal(id)();
      if (!node) return null;
      return {
        id: node.id,
        type: node.type,
        ...(Object.keys(node.props).length ? { props: node.props } : {}),
        ...(node.childIds.length
          ? {
              widgets: node.childIds
                .map((cid) => build(cid))
                .filter((n): n is LayoutNodeJson => n !== null),
            }
          : {}),
      };
    };
    return this._rootIds()
      .map((id) => build(id))
      .filter((n): n is LayoutNodeJson => n !== null);
  }

  private syncActiveDashboardSnapshot() {
    const activeId = this._activeDashboardId();
    const layout = this.exportToJson();
    const filters = { ...this._filters() };
    this._dashboards.update((list) =>
      list.map((d) => (d.id === activeId ? { ...d, layout, filters } : d))
    );
  }

  private recordHistory() {
    const snapshot = this.exportToJson();
    this._undoStack.update((s) => [...s.slice(-(MAX_HISTORY - 1)), snapshot]);
    this._redoStack.set([]);
  }

  private restoreSnapshot(tree: LayoutNodeJson[]) {
    this.nodeMap.clear();
    const roots: string[] = [];
    const walk = (node: LayoutNodeJson, parentId: string | null): string => {
      const id = node.id ?? crypto.randomUUID();
      const childIds = (node.widgets ?? []).map((c) => walk(c, id));
      this.getOrCreateSignal(id).set({
        id,
        type: node.type,
        parentId,
        props: node.props ?? {},
        childIds,
      });
      return id;
    };
    for (const rootNode of tree) {
      roots.push(walk(rootNode, null));
    }
    this._rootIds.set(roots);
  }

  private getOrCreateSignal(id: string): WritableSignal<FlatNode | undefined> {
    if (!this.nodeMap.has(id)) {
      this.nodeMap.set(id, signal<FlatNode | undefined>(undefined));
    }
    return this.nodeMap.get(id)!;
  }

  private removeSubtree(id: string) {
    const nodeSig = this.nodeMap.get(id);
    const node = nodeSig?.();
    if (node) {
      for (const childId of node.childIds) {
        this.removeSubtree(childId);
      }
    }
    nodeSig?.set(undefined);
    this.nodeMap.delete(id);
  }

  private isDescendant(ancestorId: string, candidateId: string): boolean {
    let currentId: string | null = candidateId;
    while (currentId !== null) {
      const current: FlatNode | undefined = this.nodeMap.get(currentId)?.();
      if (!current) return false;
      if (current.parentId === ancestorId) return true;
      currentId = current.parentId;
    }
    return false;
  }

  private insertAt(arr: string[], item: string, index?: number): string[] {
    if (index === undefined || index < 0 || index >= arr.length) return [...arr, item];
    return [...arr.slice(0, index), item, ...arr.slice(index)];
  }
}
