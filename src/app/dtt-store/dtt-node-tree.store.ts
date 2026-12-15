import { Injectable, Signal, WritableSignal, computed, signal } from '@angular/core';
import { generateId } from '../dtt-core/dtt-utils/dtt-id-generator.util';
import {
  DttWidgetSummary,
  FlatNode,
  LayoutNodeJson,
  LayoutProps,
  NodeType,
  shouldDeleteNodeProp,
} from './dtt.model';
import { createBlankSectionLayout } from './dtt-sample-data';

const MAX_HISTORY = 50;

export interface TreeHistorySnapshot {
  sections: LayoutNodeJson[];
  activeSectionId: string;
  aux?: unknown;
}

function cloneNodeProps(props: LayoutProps): LayoutProps {
  return typeof structuredClone === 'function'
    ? structuredClone(props)
    : JSON.parse(JSON.stringify(props));
}

@Injectable({ providedIn: 'root' })
export class DttNodeTreeStore {
  private readonly _sectionIds = signal<string[]>([]);
  private readonly _activeSectionId = signal<string>('');
  readonly selectedNodeId = signal<string | null>(null);

  readonly sectionIds = this._sectionIds.asReadonly();
  readonly activeSectionId = this._activeSectionId.asReadonly();

  private readonly nodeMap = new Map<string, WritableSignal<FlatNode | undefined>>();

  private readonly _undoStack = signal<TreeHistorySnapshot[]>([]);
  private readonly _redoStack = signal<TreeHistorySnapshot[]>([]);
  private transactionDepth = 0;
  private transactionRecorded = false;
  private captureAux: (() => unknown) | null = null;
  private restoreAux: ((aux: unknown) => void) | null = null;
  readonly canUndo = computed(() => this._undoStack().length > 0);
  readonly canRedo = computed(() => this._redoStack().length > 0);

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

  readonly activeRowIds = computed(() => {
    const secId = this._activeSectionId();
    if (!secId) return [];
    const sec = this.getOrCreateSignal(secId)();
    return (sec?.childIds ?? []).filter(
      (cid) => this.getOrCreateSignal(cid)()?.type === 'row'
    );
  });

  readonly selectedNode = computed(() => {
    const id = this.selectedNodeId();
    return id ? this.getOrCreateSignal(id)() ?? null : null;
  });

  selectNode(id: string): Signal<FlatNode | undefined> {
    return this.getOrCreateSignal(id).asReadonly();
  }

  // --- Generic Property Add / Update / Delete (works for ANY node & ANY property) ---

  setNodeField(id: string, field: 'name' | 'value', value: string): boolean {
    const nodeSig = this.getOrCreateSignal(id);
    const current = nodeSig();
    if (!current || current[field] === value) return false;
    this.recordHistory();
    nodeSig.set({ ...current, [field]: value });
    return true;
  }

  setLayoutProp(id: string, key: string, value: unknown): boolean {
    const cleanKey = key.trim();
    if (!cleanKey) return false;
    if (shouldDeleteNodeProp(cleanKey, value)) {
      return this.deleteLayoutProp(id, cleanKey);
    }
    const nodeSig = this.getOrCreateSignal(id);
    const current = nodeSig();
    if (!current || current.layoutProps?.[cleanKey] === value) return false;
    this.recordHistory();
    nodeSig.set({
      ...current,
      layoutProps: { ...current.layoutProps, [cleanKey]: value },
    });
    return true;
  }

  deleteLayoutProp(id: string, key: string): boolean {
    const nodeSig = this.getOrCreateSignal(id);
    const current = nodeSig();
    if (!current || !(key in current.layoutProps)) return false;
    this.recordHistory();
    const { [key]: _, ...rest } = current.layoutProps;
    nodeSig.set({ ...current, layoutProps: rest });
    return true;
  }

  // --- Section Tab CRUD ---

  setActiveSection(sectionId: string) {
    if (this._sectionIds().includes(sectionId)) {
      this._activeSectionId.set(sectionId);
      this.selectedNodeId.set(null);
    }
  }

  createSection(title: string): string {
    const cleanTitle = title.trim() || `My Dashboard ${this._sectionIds().length + 1}`;
    return this.addSectionFromTemplate(createBlankSectionLayout(cleanTitle));
  }

  addSectionFromTemplate(template: LayoutNodeJson, insertAfterId?: string): string {
    this.recordHistory();
    const secId = this.instantiateSubtree(template, null);
    this._sectionIds.update((ids) => {
      if (insertAfterId) {
        const idx = ids.indexOf(insertAfterId);
        if (idx !== -1) return [...ids.slice(0, idx + 1), secId, ...ids.slice(idx + 1)];
      }
      return [...ids, secId];
    });
    this._activeSectionId.set(secId);
    return secId;
  }

  cloneSection(sectionId: string): string | null {
    const json = this.serializeSubtree(sectionId);
    if (!json) return null;
    const header = json.widgets?.find((w) => w.type === 'header');
    const baseTitle = header?.value?.trim() || String(json.layoutProps?.label ?? '').trim() || 'Section';
    const copyTitle = `${baseTitle} (Copy)`;
    if (header) header.value = copyTitle;
    if (json.layoutProps?.label) json.layoutProps = { ...json.layoutProps, label: copyTitle };
    return this.addSectionFromTemplate(json, sectionId);
  }

  renameSection(sectionId: string, title: string): string | null {
    const clean = title.trim();
    if (!clean) return null;
    const sec = this.getOrCreateSignal(sectionId)();
    const headerId = sec?.childIds.find(
      (cid) => this.getOrCreateSignal(cid)()?.type === 'header'
    );
    if (!headerId) return null;
    this.setNodeField(headerId, 'value', clean);
    return headerId;
  }

  deleteSection(sectionId: string): boolean {
    if (!this._sectionIds().includes(sectionId)) return false;
    this.recordHistory();
    this._sectionIds.update((ids) => ids.filter((id) => id !== sectionId));
    this.removeSubtree(sectionId);
    if (this._activeSectionId() === sectionId) {
      this._activeSectionId.set(this._sectionIds()[0] ?? '');
    }
    if (this.selectedNodeId() === sectionId) {
      this.selectedNodeId.set(null);
    }
    return true;
  }

  reorderSections(orderedIds: string[]): boolean {
    const current = this._sectionIds();
    const validSet = new Set(current);
    const next = orderedIds.filter((id) => validSet.has(id));
    for (const id of current) {
      if (!next.includes(id)) next.push(id);
    }
    if (next.length === current.length && next.every((id, i) => id === current[i])) {
      return false;
    }
    this.recordHistory();
    this._sectionIds.set(next);
    return true;
  }

  // --- Node Tree CRUD ---

  runTransaction<T>(fn: () => T): T {
    const isOuter = this.transactionDepth === 0;
    if (isOuter) {
      this.transactionRecorded = false;
    }
    this.transactionDepth++;
    try {
      return fn();
    } finally {
      this.transactionDepth--;
      if (isOuter) {
        this.transactionRecorded = false;
      }
    }
  }

  addNode(
    parentId: string | null,
    type: NodeType,
    layoutProps: LayoutProps = {},
    index?: number
  ): string {
    return this.runTransaction(() => {
      const effectiveParentId =
        parentId ?? (this._activeSectionId() || this.createSection('My Dashboard 1'));
      this.recordHistory();
      const id = generateId(type);

      this.getOrCreateSignal(id).set({
        id,
        type,
        name: type,
        parentId: effectiveParentId,
        layoutProps: cloneNodeProps(layoutProps),
        childIds: [],
      });

      if (type === 'row' && parentId === null) {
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

      return id;
    });
  }

  cloneNode(id: string): { clonedId: string; parentId: string | null } | null {
    const existing = this.getOrCreateSignal(id)();
    if (!existing) return null;
    if (existing.parentId === null) {
      const secId = this.cloneSection(id);
      return secId ? { clonedId: secId, parentId: null } : null;
    }
    const json = this.serializeSubtree(id);
    if (!json) return null;
    if ((json.type === 'chart' || json.type === 'grid') && json.layoutProps?.label) {
      json.layoutProps = { ...json.layoutProps, label: `${json.layoutProps.label} (Copy)` };
    }
    this.recordHistory();
    const clonedId = this.instantiateSubtree(json, existing.parentId);
    this.getOrCreateSignal(existing.parentId).update((p) => {
      if (!p) return p;
      const idx = p.childIds.indexOf(id);
      return {
        ...p,
        childIds: this.insertAt(p.childIds, clonedId, idx === -1 ? undefined : idx + 1),
      };
    });
    return { clonedId, parentId: existing.parentId };
  }

  deleteNode(id: string): string | null {
    const node = this.getOrCreateSignal(id)();
    if (!node) return null;
    this.recordHistory();

    if (node.parentId === null) {
      this._sectionIds.update((ids) => ids.filter((sid) => sid !== id));
    } else {
      this.getOrCreateSignal(node.parentId).update((p) =>
        p ? { ...p, childIds: p.childIds.filter((cid) => cid !== id) } : p
      );
    }

    this.removeSubtree(id);
    this.pruneEmptyContainers(node.parentId);
    if (this.selectedNodeId() === id) {
      this.selectedNodeId.set(null);
    }
    return node.parentId;
  }

  moveRowByOffset(rowId: string, delta: -1 | 1): string | null {
    const secId = this._activeSectionId();
    const secSig = this.getOrCreateSignal(secId);
    const sec = secSig();
    if (!sec) return null;

    const rowIds = this.activeRowIds();
    const idx = rowIds.indexOf(rowId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= rowIds.length) return null;

    this.recordHistory();
    const headers = sec.childIds.filter(
      (cid) => this.getOrCreateSignal(cid)()?.type === 'header'
    );
    const copy = [...rowIds];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    secSig.set({ ...sec, childIds: [...headers, ...copy] });
    return secId;
  }

  moveNode(nodeId: string, targetParentId: string | null, targetIndex?: number): string | null {
    const nodeSig = this.nodeMap.get(nodeId);
    const node = nodeSig?.();
    if (!node) return null;

    const effectiveTarget = targetParentId ?? this._activeSectionId();
    if (effectiveTarget === nodeId || this.isDescendant(nodeId, effectiveTarget)) {
      return null;
    }

    this.recordHistory();
    const sourceParentId = node.parentId;

    if (sourceParentId === effectiveTarget) {
      const reorder = (ids: string[]) => {
        const isSectionTarget = this.getOrCreateSignal(effectiveTarget)()?.type === 'section';
        const headerOffset = isSectionTarget
          ? ids.filter((cid) => this.getOrCreateSignal(cid)()?.type === 'header').length
          : 0;
        const rawTarget = targetIndex !== undefined ? targetIndex + headerOffset : undefined;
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
      this.pruneEmptyContainers(sourceParentId);
    }

    return effectiveTarget;
  }

  // --- History & Serialization ---

  registerHistoryAux(capture: () => unknown, restore: (aux: unknown) => void): void {
    this.captureAux = capture;
    this.restoreAux = restore;
  }

  captureSnapshot(): TreeHistorySnapshot {
    return {
      sections: this.exportToJson(),
      activeSectionId: this._activeSectionId(),
      ...(this.captureAux ? { aux: this.captureAux() } : {}),
    };
  }

  pushUndoSnapshot(snapshot: TreeHistorySnapshot): void {
    this._undoStack.update((s) => [...s.slice(-(MAX_HISTORY - 1)), snapshot]);
    this._redoStack.set([]);
  }

  undo(): boolean {
    const stack = this._undoStack();
    if (!stack.length) return false;
    const prev = stack[stack.length - 1];
    this._undoStack.set(stack.slice(0, -1));
    this._redoStack.update((r) => [...r, this.captureSnapshot()]);
    this.restoreSnapshot(prev.sections, prev.activeSectionId);
    if (prev.aux !== undefined) {
      this.restoreAux?.(prev.aux);
    }
    return true;
  }

  redo(): boolean {
    const stack = this._redoStack();
    if (!stack.length) return false;
    const next = stack[stack.length - 1];
    this._redoStack.set(stack.slice(0, -1));
    this._undoStack.update((u) => [...u, this.captureSnapshot()]);
    this.restoreSnapshot(next.sections, next.activeSectionId);
    if (next.aux !== undefined) {
      this.restoreAux?.(next.aux);
    }
    return true;
  }

  replaceSectionsWithHistory(sections: LayoutNodeJson[]): void {
    this.recordHistory();
    this.restoreSnapshot(sections, sections[0]?.id);
  }

  resetHistory() {
    this._undoStack.set([]);
    this._redoStack.set([]);
  }

  exportSectionJson(sectionId: string): LayoutNodeJson | null {
    return this.serializeSubtree(sectionId);
  }

  exportToJson(): LayoutNodeJson[] {
    return this._sectionIds()
      .map((id) => this.serializeSubtree(id))
      .filter((n): n is LayoutNodeJson => n !== null);
  }

  private serializeSubtree(id: string): LayoutNodeJson | null {
    const node = this.getOrCreateSignal(id)();
    if (!node) return null;
    return {
      type: node.type,
      id: node.id,
      name: node.name,
      ...(node.value !== undefined ? { value: node.value } : {}),
      ...(Object.keys(node.layoutProps).length
        ? { layoutProps: cloneNodeProps(node.layoutProps) }
        : {}),
      ...(node.childIds.length
        ? {
            widgets: node.childIds
              .map((cid) => this.serializeSubtree(cid))
              .filter((n): n is LayoutNodeJson => n !== null),
          }
        : {}),
    };
  }

  restoreSnapshot(sections: LayoutNodeJson[], preferredActiveSectionId?: string) {
    const prevIds = new Set(this.nodeMap.keys());
    const nextIds = new Set<string>();
    const secIds: string[] = [];

    const walk = (node: LayoutNodeJson, parentId: string | null): string => {
      const id = node.id || generateId(node.type);
      const childIds = (node.widgets ?? []).map((c) => walk(c, id));
      nextIds.add(id);
      this.getOrCreateSignal(id).set({
        id,
        type: node.type,
        name: node.name ?? node.type,
        value: node.value,
        parentId,
        layoutProps: cloneNodeProps(node.layoutProps ?? {}),
        childIds,
      });
      return id;
    };

    for (const sec of sections) {
      secIds.push(walk(sec, null));
    }

    for (const oldId of prevIds) {
      if (!nextIds.has(oldId)) {
        this.nodeMap.get(oldId)?.set(undefined);
        this.nodeMap.delete(oldId);
      }
    }

    this._sectionIds.set(secIds);

    const targetActive =
      preferredActiveSectionId && secIds.includes(preferredActiveSectionId)
        ? preferredActiveSectionId
        : secIds.includes(this._activeSectionId())
          ? this._activeSectionId()
          : (secIds[0] ?? '');
    this._activeSectionId.set(targetActive);

    const sel = this.selectedNodeId();
    if (sel && !nextIds.has(sel)) {
      this.selectedNodeId.set(null);
    }
  }

  getNodeSnapshot(id: string): FlatNode | undefined {
    return this.getOrCreateSignal(id)();
  }

  getAllWidgetRefs(): { widgetId: string; datasetId?: string }[] {
    const refs: { widgetId: string; datasetId?: string }[] = [];
    for (const nodeSig of this.nodeMap.values()) {
      const node = nodeSig();
      if (node && (node.type === 'chart' || node.type === 'grid')) {
        refs.push({
          widgetId: node.id,
          datasetId:
            typeof node.layoutProps?.datasetId === 'string'
              ? node.layoutProps.datasetId
              : undefined,
        });
      }
    }
    return refs;
  }

  getAllWidgetSummaries(): DttWidgetSummary[] {
    const list: DttWidgetSummary[] = [];
    for (const nodeSig of this.nodeMap.values()) {
      const node = nodeSig();
      if (node && (node.type === 'chart' || node.type === 'grid')) {
        list.push({
          id: node.id,
          type: node.type,
          label: String(node.layoutProps?.label ?? node.id),
          datasetId:
            typeof node.layoutProps?.datasetId === 'string'
              ? node.layoutProps.datasetId
              : undefined,
        });
      }
    }
    return list;
  }

  private instantiateSubtree(node: LayoutNodeJson, parentId: string | null): string {
    const id = generateId(node.type);
    const childIds = (node.widgets ?? []).map((c) => this.instantiateSubtree(c, id));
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
  }

  private recordHistory() {
    if (this.transactionDepth > 0) {
      if (this.transactionRecorded) return;
      this.transactionRecorded = true;
    }
    this.pushUndoSnapshot(this.captureSnapshot());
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

  rebalanceRowColumns(rowId: string): void {
    const row = this.nodeMap.get(rowId)?.();
    if (!row || row.type !== 'row' || row.childIds.length === 0) return;
    const count = row.childIds.length;
    const base = Math.max(1, Math.floor(12 / count));
    const rem = Math.max(0, 12 - base * count);
    row.childIds.forEach((colId, idx) => {
      const width = base + (idx < rem ? 1 : 0);
      this.getOrCreateSignal(colId).update((col) =>
        col ? { ...col, layoutProps: { ...col.layoutProps, columnWidth: width } } : col
      );
    });
  }

  private pruneEmptyContainers(containerId: string | null) {
    let currId = containerId;
    while (currId !== null) {
      const node = this.nodeMap.get(currId)?.();
      if (!node || (node.type !== 'column' && node.type !== 'row') || node.childIds.length > 0) {
        break;
      }
      const removedType = node.type;
      const parentId = node.parentId;
      if (parentId !== null) {
        this.getOrCreateSignal(parentId).update((p) =>
          p ? { ...p, childIds: p.childIds.filter((cid) => cid !== currId) } : p
        );
      }
      this.removeSubtree(currId);
      if (this.selectedNodeId() === currId) {
        this.selectedNodeId.set(null);
      }
      if (removedType === 'column' && parentId !== null) {
        const parentRow = this.nodeMap.get(parentId)?.();
        if (parentRow && parentRow.type === 'row' && parentRow.childIds.length > 0) {
          this.rebalanceRowColumns(parentId);
          break;
        }
      }
      currId = parentId;
    }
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
