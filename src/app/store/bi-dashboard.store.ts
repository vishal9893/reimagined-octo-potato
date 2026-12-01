import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, Signal, WritableSignal, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, EMPTY, filter, finalize, switchMap, tap } from 'rxjs';
import {
  AppModuleView,
  BiDataset,
  BiFilterState,
  FlatNode,
  LayoutNodeJson,
  LayoutProps,
  NodeChangeEvent,
  NodeType,
  SavedWorkspacePayload,
  ScopedFilterChip,
} from './bi.model';
import { DEFAULT_SECTIONS, SAMPLE_SALES_DATA } from './sample-bi-data';

const MAX_HISTORY = 50;
const STORAGE_KEY = 'angular21_superset_sections_v1';

@Injectable({ providedIn: 'root' })
export class BiDashboardStore {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/dashboards';

  readonly activeModule = signal<AppModuleView>('dashboards');
  readonly isEditMode = signal(false);
  readonly isFilterPanelOpen = signal(true);
  readonly isChartModalOpen = signal(false);

  // Sections (each section = 1 tab; its first 'header' child = tab title)
  private readonly _sectionIds = signal<string[]>([]);
  private readonly _activeSectionId = signal<string>('');
  readonly sectionIds = this._sectionIds.asReadonly();
  readonly activeSectionId = this._activeSectionId.asReadonly();

  private readonly nodeMap = new Map<string, WritableSignal<FlatNode | undefined>>();

  // Derived tabs list: reads the first 'header' child inside each section
  readonly tabs = computed(() =>
    this._sectionIds().map((secId) => {
      const sec = this.getOrCreateSignal(secId)();
      const headerId = (sec?.childIds ?? []).find(
        (cid) => this.getOrCreateSignal(cid)()?.type === 'header'
      );
      const headerNode = headerId ? this.getOrCreateSignal(headerId)() : undefined;
      return {
        id: secId,
        headerId: headerId ?? null,
        title: headerNode?.value ?? 'Untitled Tab',
      };
    })
  );

  // Derived rows for the currently active section (excludes the 'header' node)
  readonly activeRowIds = computed(() => {
    const secId = this._activeSectionId();
    if (!secId) return [];
    const sec = this.getOrCreateSignal(secId)();
    return (sec?.childIds ?? []).filter(
      (cid) => this.getOrCreateSignal(cid)()?.type === 'row'
    );
  });

  // Datasets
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
  private readonly _filters = signal<BiFilterState>({
    dateRange: 'all',
    region: 'all',
    category: 'all',
    search: '',
  });
  readonly filters = this._filters.asReadonly();
  readonly crossFilter = signal<{ dimension: 'region' | 'category'; value: string } | null>(null);

  // 3-Level Scoped Filter Chips: Dashboard -> Section -> Widget
  private readonly _dashboardFilterChips = signal<ScopedFilterChip[]>([]);
  private readonly _sectionFilterChips = signal<Record<string, ScopedFilterChip[]>>({});
  private readonly _widgetFilterChips = signal<Record<string, ScopedFilterChip[]>>({});
  readonly dashboardFilterChips = this._dashboardFilterChips.asReadonly();
  readonly sectionFilterChips = this._sectionFilterChips.asReadonly();
  readonly widgetFilterChips = this._widgetFilterChips.asReadonly();

  readonly activeSectionFilterChips = computed(
    () => this._sectionFilterChips()[this._activeSectionId()] ?? []
  );

  readonly activeWidgetFiltersList = computed(() => {
    const map = this._widgetFilterChips();
    return Object.entries(map)
      .filter(([, chips]) => chips.length > 0)
      .map(([widgetId, chips]) => {
        const node = this.getOrCreateSignal(widgetId)();
        return {
          widgetId,
          widgetLabel: String(node?.layoutProps?.label ?? widgetId),
          chips,
        };
      });
  });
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
          this._isSaving.set(true);
          this._saveError.set(null);
        }),
        switchMap(() => {
          const payload: SavedWorkspacePayload = {
            sections: this.exportToJson(),
            filters: { ...this._filters() },
            dashboardFilterChips: this._dashboardFilterChips(),
            sectionFilterChips: this._sectionFilterChips(),
            widgetFilterChips: this._widgetFilterChips(),
          };
          return this.http.put<void>(this.apiUrl, payload).pipe(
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

  getFullWorkspacePayload(): SavedWorkspacePayload {
    return {
      sections: this.exportToJson(),
      filters: { ...this._filters() },
      dashboardFilterChips: this._dashboardFilterChips(),
      sectionFilterChips: this._sectionFilterChips(),
      widgetFilterChips: this._widgetFilterChips(),
    };
  }

  saveNow(): SavedWorkspacePayload {
    const payload = this.getFullWorkspacePayload();
    this._isSaving.set(true);
    this._saveError.set(null);
    this.http
      .put<void>(this.apiUrl, payload)
      .pipe(
        tap(() => this._lastSavedAt.set(new Date().toLocaleTimeString())),
        catchError((err: HttpErrorResponse) => {
          this._saveError.set(err.error?.message || 'Save failed.');
          return EMPTY;
        }),
        finalize(() => this._isSaving.set(false))
      )
      .subscribe();
    console.log('[BiDashboardStore Saved JSON]', payload);
    return payload;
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

  // --- Section (Tab) Lifecycle ---

  initFromSections(
    sections: LayoutNodeJson[],
    filters?: BiFilterState,
    scoped?: Pick<SavedWorkspacePayload, 'dashboardFilterChips' | 'sectionFilterChips' | 'widgetFilterChips'>
  ) {
    const list = sections.length ? sections : structuredClone(DEFAULT_SECTIONS);
    this._undoStack.set([]);
    this._redoStack.set([]);
    if (filters) this._filters.set({ ...filters });
    this._dashboardFilterChips.set(scoped?.dashboardFilterChips ?? []);
    this._sectionFilterChips.set(scoped?.sectionFilterChips ?? {});
    this._widgetFilterChips.set(scoped?.widgetFilterChips ?? {});
    this.restoreSnapshot(list);
    this._activeSectionId.set(this._sectionIds()[0] ?? '');
    this._lastChange.set(null);
  }

  resetToDefault() {
    localStorage.removeItem(STORAGE_KEY);
    this.initFromSections(structuredClone(DEFAULT_SECTIONS), {
      dateRange: 'all',
      region: 'all',
      category: 'all',
      search: '',
    });
    this.isEditMode.set(false);
    this._lastSavedAt.set(null);
    this._saveError.set(null);
  }

  createSectionTab(title: string) {
    this.recordHistory();
    const secId = `section-${crypto.randomUUID().slice(0, 8)}`;
    const headerId = `header-${crypto.randomUUID().slice(0, 8)}`;
    const rowId = `row-${crypto.randomUUID().slice(0, 8)}`;
    const col1Id = `column-${crypto.randomUUID().slice(0, 8)}`;
    const col2Id = `column-${crypto.randomUUID().slice(0, 8)}`;

    this.getOrCreateSignal(headerId).set({
      id: headerId,
      type: 'header',
      name: 'header',
      value: title.trim() || `My Dashboard ${this._sectionIds().length + 1}`,
      parentId: secId,
      layoutProps: {},
      childIds: [],
    });
    this.getOrCreateSignal(col1Id).set({
      id: col1Id,
      type: 'column',
      name: 'column',
      parentId: rowId,
      layoutProps: { columnWidth: 6 },
      childIds: [],
    });
    this.getOrCreateSignal(col2Id).set({
      id: col2Id,
      type: 'column',
      name: 'column',
      parentId: rowId,
      layoutProps: { columnWidth: 6 },
      childIds: [],
    });
    this.getOrCreateSignal(rowId).set({
      id: rowId,
      type: 'row',
      name: 'row',
      parentId: secId,
      layoutProps: {},
      childIds: [col1Id, col2Id],
    });
    this.getOrCreateSignal(secId).set({
      id: secId,
      type: 'section',
      name: 'section',
      parentId: null,
      layoutProps: {},
      childIds: [headerId, rowId],
    });

    this._sectionIds.update((ids) => [...ids, secId]);
    this._activeSectionId.set(secId);
    this.activeModule.set('dashboards');
    this.isEditMode.set(true);
    this._lastChange.set({ action: 'section', nodeId: secId, parentId: null });
  }

  addSectionFromTemplate(template: LayoutNodeJson) {
    this.recordHistory();

    const cloneWithFreshIds = (node: LayoutNodeJson, parentId: string | null): string => {
      const id = `${node.type}-${crypto.randomUUID().slice(0, 8)}`;
      const childIds = (node.widgets ?? []).map((c) => cloneWithFreshIds(c, id));
      this.getOrCreateSignal(id).set({
        id,
        type: node.type,
        name: node.name ?? node.type,
        value: node.value,
        parentId,
        layoutProps: { ...(node.layoutProps ?? {}) },
        childIds,
      });
      return id;
    };

    const secId = cloneWithFreshIds(template, null);
    this._sectionIds.update((ids) => [...ids, secId]);
    this._activeSectionId.set(secId);
    this.activeModule.set('dashboards');
    this.isEditMode.set(true);
    this._lastChange.set({ action: 'section', nodeId: secId, parentId: null });
  }

  renameSectionTab(sectionId: string, title: string) {
    const clean = title.trim();
    if (!clean) return;
    const sec = this.getOrCreateSignal(sectionId)();
    const headerId = sec?.childIds.find(
      (cid) => this.getOrCreateSignal(cid)()?.type === 'header'
    );
    if (!headerId) return;

    this.recordHistory();
    this.getOrCreateSignal(headerId).update((h) => (h ? { ...h, value: clean } : h));
    this._lastChange.set({ action: 'update', nodeId: headerId, parentId: sectionId });
  }

  switchSectionTab(sectionId: string) {
    if (!this._sectionIds().includes(sectionId)) return;
    this._activeSectionId.set(sectionId);
    this.crossFilter.set(null);
  }

  deleteSectionTab(sectionId: string) {
    if (this._sectionIds().length <= 1) return;
    this.recordHistory();
    this._sectionIds.update((ids) => ids.filter((id) => id !== sectionId));
    this.removeSubtree(sectionId);
    if (this._activeSectionId() === sectionId) {
      this._activeSectionId.set(this._sectionIds()[0] ?? '');
    }
    this._lastChange.set({ action: 'delete', nodeId: sectionId, parentId: null });
  }

  // --- Filters ---

  updateFilter<K extends keyof BiFilterState>(key: K, value: BiFilterState[K]) {
    this._filters.update((f) => ({ ...f, [key]: value }));
    this._lastChange.set({ action: 'filter', nodeId: key, parentId: null });
  }

  resetFilters() {
    this._filters.set({ dateRange: 'all', region: 'all', category: 'all', search: '' });
    this._dashboardFilterChips.set([]);
    this._sectionFilterChips.set({});
    this._widgetFilterChips.set({});
    this.crossFilter.set(null);
    this._lastChange.set({ action: 'filter', nodeId: 'reset', parentId: null });
  }

  addScopedFilterChip(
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
    const upsert = (list: ScopedFilterChip[]) => [
      ...list.filter((c) => c.key !== key),
      chip,
    ];

    if (level === 'dashboard') {
      this._dashboardFilterChips.update(upsert);
    } else if (level === 'section') {
      const secId = targetId || this._activeSectionId();
      if (!secId) return;
      this._sectionFilterChips.update((m) => ({
        ...m,
        [secId]: upsert(m[secId] ?? []),
      }));
    } else if (level === 'widget' && targetId) {
      this._widgetFilterChips.update((m) => ({
        ...m,
        [targetId]: upsert(m[targetId] ?? []),
      }));
    }
    this._lastChange.set({ action: 'filter', nodeId: targetId ?? level, parentId: null });
  }

  removeScopedFilterChip(
    level: 'dashboard' | 'section' | 'widget',
    chipId: string,
    targetId?: string
  ) {
    if (level === 'dashboard') {
      this._dashboardFilterChips.update((l) => l.filter((c) => c.id !== chipId));
    } else if (level === 'section') {
      const secId = targetId || this._activeSectionId();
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
    this._lastChange.set({ action: 'filter', nodeId: chipId, parentId: null });
  }

  getRecordsForWidget(widgetId?: string) {
    const base = this.filteredRecords();
    const dashChips = this._dashboardFilterChips();
    const secChips = this._sectionFilterChips()[this._activeSectionId()] ?? [];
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

  // --- Tree Node Operations ---

  selectNode(id: string): Signal<FlatNode | undefined> {
    return this.getOrCreateSignal(id).asReadonly();
  }

  addNode(
    parentId: string | null,
    type: NodeType,
    layoutProps: LayoutProps = {},
    index?: number
  ): string {
    this.recordHistory();
    const effectiveParentId = parentId ?? this._activeSectionId();
    const id = `${type}-${crypto.randomUUID().slice(0, 8)}`;

    this.getOrCreateSignal(id).set({
      id,
      type,
      name: type,
      parentId: effectiveParentId,
      layoutProps,
      childIds: [],
    });

    if (type === 'row' && parentId === null) {
      // Insert row inside active section after header (so header stays at index 0)
      this.getOrCreateSignal(effectiveParentId).update((sec) => {
        if (!sec) return sec;
        const headerOffset = sec.childIds.filter(
          (cid) => this.getOrCreateSignal(cid)()?.type === 'header'
        ).length;
        const targetIdx =
          index !== undefined ? Math.max(headerOffset, index + headerOffset) : undefined;
        return { ...sec, childIds: this.insertAt(sec.childIds, id, targetIdx) };
      });
    } else {
      this.getOrCreateSignal(effectiveParentId).update((p) =>
        p ? { ...p, childIds: this.insertAt(p.childIds, id, index) } : p
      );
    }

    this._lastChange.set({ action: 'add', nodeId: id, parentId: effectiveParentId });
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
    const row = this.getOrCreateSignal(firstRowId)();
    const firstColId = row?.childIds[0];
    if (!firstColId) {
      const colId = this.addNode(firstRowId, 'column', { columnWidth: 6 });
      this.addNode(colId, type, layoutProps);
      return;
    }
    this.addNode(firstColId, type, layoutProps);
  }

  deleteNode(id: string) {
    const node = this.getOrCreateSignal(id)();
    if (!node) return;
    this.recordHistory();

    if (node.parentId === null) {
      this._sectionIds.update((ids) => ids.filter((sid) => sid !== id));
    } else {
      this.getOrCreateSignal(node.parentId).update((p) =>
        p ? { ...p, childIds: p.childIds.filter((cid) => cid !== id) } : p
      );
    }

    this.removeSubtree(id);
    this._lastChange.set({ action: 'delete', nodeId: id, parentId: node.parentId });
  }

  updateLayoutProp(id: string, key: string, value: unknown) {
    const nodeSig = this.getOrCreateSignal(id);
    const current = nodeSig();
    if (!current) return;
    this.recordHistory();

    nodeSig.set({
      ...current,
      layoutProps: { ...current.layoutProps, [key]: value },
    });
    this._lastChange.set({ action: 'update', nodeId: id, parentId: current.parentId });
  }

  moveRowByOffset(rowId: string, delta: -1 | 1) {
    const secId = this._activeSectionId();
    const secSig = this.getOrCreateSignal(secId);
    const sec = secSig();
    if (!sec) return;

    const rowIds = this.activeRowIds();
    const idx = rowIds.indexOf(rowId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= rowIds.length) return;

    this.recordHistory();
    const headers = sec.childIds.filter(
      (cid) => this.getOrCreateSignal(cid)()?.type === 'header'
    );
    const copy = [...rowIds];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    secSig.set({ ...sec, childIds: [...headers, ...copy] });
    this._lastChange.set({ action: 'move', nodeId: rowId, parentId: secId });
  }

  moveNode(nodeId: string, targetParentId: string | null, targetIndex?: number) {
    const nodeSig = this.nodeMap.get(nodeId);
    const node = nodeSig?.();
    if (!node) return;

    const effectiveTarget = targetParentId ?? this._activeSectionId();
    if (effectiveTarget === nodeId || this.isDescendant(nodeId, effectiveTarget)) {
      return;
    }

    this.recordHistory();
    const sourceParentId = node.parentId;

    if (sourceParentId === effectiveTarget) {
      const reorder = (ids: string[]) => {
        const isSectionTarget = this.getOrCreateSignal(effectiveTarget)()?.type === 'section';
        const headerOffset = isSectionTarget
          ? ids.filter((cid) => this.getOrCreateSignal(cid)()?.type === 'header').length
          : 0;
        const rawTarget =
          targetIndex !== undefined ? targetIndex + headerOffset : undefined;
        const oldIndex = ids.indexOf(nodeId);
        const adjusted =
          rawTarget !== undefined && oldIndex !== -1 && oldIndex < rawTarget
            ? rawTarget - 1
            : rawTarget;
        return this.insertAt(ids.filter((id) => id !== nodeId), nodeId, adjusted);
      };
      this.getOrCreateSignal(sourceParentId).update((p) =>
        p ? { ...p, childIds: reorder(p.childIds) } : p
      );
    } else {
      if (sourceParentId !== null) {
        this.getOrCreateSignal(sourceParentId).update((p) =>
          p ? { ...p, childIds: p.childIds.filter((id) => id !== nodeId) } : p
        );
      }
      this.getOrCreateSignal(effectiveTarget).update((p) =>
        p ? { ...p, childIds: this.insertAt(p.childIds, nodeId, targetIndex) } : p
      );
      nodeSig!.set({ ...node, parentId: effectiveTarget });
    }

    this._lastChange.set({ action: 'move', nodeId, parentId: effectiveTarget });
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
        type: node.type,
        id: node.id,
        name: node.name,
        ...(node.value !== undefined ? { value: node.value } : {}),
        ...(Object.keys(node.layoutProps).length ? { layoutProps: node.layoutProps } : {}),
        ...(node.childIds.length
          ? {
              widgets: node.childIds
                .map((cid) => build(cid))
                .filter((n): n is LayoutNodeJson => n !== null),
            }
          : {}),
      };
    };

    return this._sectionIds()
      .map((id) => build(id))
      .filter((n): n is LayoutNodeJson => n !== null);
  }

  private recordHistory() {
    const snapshot = this.exportToJson();
    this._undoStack.update((s) => [...s.slice(-(MAX_HISTORY - 1)), snapshot]);
    this._redoStack.set([]);
  }

  private restoreSnapshot(sections: LayoutNodeJson[]) {
    this.nodeMap.clear();
    const secIds: string[] = [];

    const walk = (node: LayoutNodeJson, parentId: string | null): string => {
      const id = node.id || `${node.type}-${crypto.randomUUID().slice(0, 8)}`;
      const childIds = (node.widgets ?? []).map((c) => walk(c, id));
      this.getOrCreateSignal(id).set({
        id,
        type: node.type,
        name: node.name ?? node.type,
        value: node.value,
        parentId,
        layoutProps: node.layoutProps ?? {},
        childIds,
      });
      return id;
    };

    for (const sec of sections) {
      secIds.push(walk(sec, null));
    }
    this._sectionIds.set(secIds);
    if (!secIds.includes(this._activeSectionId())) {
      this._activeSectionId.set(secIds[0] ?? '');
    }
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
