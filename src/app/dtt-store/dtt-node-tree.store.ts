import { Injectable, Signal, WritableSignal, computed, signal } from '@angular/core';
import { FlatNode, LayoutNodeJson, LayoutProps, NodeType } from './dtt.model';

const MAX_HISTORY = 50;

@Injectable({ providedIn: 'root' })
export class NodeTreeStore {
  private readonly _sectionIds = signal<string[]>([]);
  private readonly _activeSectionId = signal<string>('');
  readonly selectedNodeId = signal<string | null>(null);

  readonly sectionIds = this._sectionIds.asReadonly();
  readonly activeSectionId = this._activeSectionId.asReadonly();

  private readonly nodeMap = new Map<string, WritableSignal<FlatNode | undefined>>();

  private readonly _undoStack = signal<LayoutNodeJson[][]>([]);
  private readonly _redoStack = signal<LayoutNodeJson[][]>([]);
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
    if (!current) return false;
    this.recordHistory();
    nodeSig.set({ ...current, [field]: value });
    return true;
  }

  setLayoutProp(id: string, key: string, value: unknown): boolean {
    const cleanKey = key.trim();
    if (!cleanKey) return false;
    const nodeSig = this.getOrCreateSignal(id);
    const current = nodeSig();
    if (!current) return false;
    this.recordHistory();
    nodeSig.set({
      ...current,
      layoutProps: { ...current.layoutProps, [cleanKey]: value },
    });
    return true;
  }

  patchLayoutProps(id: string, patch: Partial<LayoutProps>): boolean {
    const nodeSig = this.getOrCreateSignal(id);
    const current = nodeSig();
    if (!current) return false;
    this.recordHistory();
    nodeSig.set({
      ...current,
      layoutProps: { ...current.layoutProps, ...patch },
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
    return secId;
  }

  addSectionFromTemplate(template: LayoutNodeJson): string {
    this.recordHistory();
    const clone = (node: LayoutNodeJson, parentId: string | null): string => {
      const id = `${node.type}-${crypto.randomUUID().slice(0, 8)}`;
      const childIds = (node.widgets ?? []).map((c) => clone(c, id));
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
    const secId = clone(template, null);
    this._sectionIds.update((ids) => [...ids, secId]);
    this._activeSectionId.set(secId);
    return secId;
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

  addNode(
    parentId: string | null,
    type: NodeType,
    layoutProps: LayoutProps = {},
    index?: number
  ): string {
    const effectiveParentId = parentId ?? (this._activeSectionId() || this.createSection('My Dashboard 1'));
    this.recordHistory();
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
    }

    return effectiveTarget;
  }

  // --- History & Serialization ---

  undo(): boolean {
    const stack = this._undoStack();
    if (!stack.length) return false;
    const prev = stack[stack.length - 1];
    this._undoStack.set(stack.slice(0, -1));
    this._redoStack.update((r) => [...r, this.exportToJson()]);
    this.restoreSnapshot(prev);
    return true;
  }

  redo(): boolean {
    const stack = this._redoStack();
    if (!stack.length) return false;
    const next = stack[stack.length - 1];
    this._redoStack.set(stack.slice(0, -1));
    this._undoStack.update((u) => [...u, this.exportToJson()]);
    this.restoreSnapshot(next);
    return true;
  }

  resetHistory() {
    this._undoStack.set([]);
    this._redoStack.set([]);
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

  restoreSnapshot(sections: LayoutNodeJson[]) {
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

  getNodeSnapshot(id: string): FlatNode | undefined {
    return this.getOrCreateSignal(id)();
  }

  private recordHistory() {
    const snapshot = this.exportToJson();
    this._undoStack.update((s) => [...s.slice(-(MAX_HISTORY - 1)), snapshot]);
    this._redoStack.set([]);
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
