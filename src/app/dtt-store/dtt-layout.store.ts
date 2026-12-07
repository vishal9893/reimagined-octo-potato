import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, Signal, WritableSignal, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, EMPTY, filter, finalize, switchMap, tap } from 'rxjs';
import { FlatNode, LayoutNodeJson, NodeChangeEvent, NodeType } from './dtt-layout.model';

const MAX_HISTORY = 50;

@Injectable({ providedIn: 'root' })
export class LayoutStore {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/layout';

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
        filter((event): event is NodeChangeEvent => event !== null),
        debounceTime(800),
        tap(() => {
          this._isSaving.set(true);
          this._saveError.set(null);
        }),
        switchMap(() =>
          this.http.put<void>(this.apiUrl, this.exportToJson()).pipe(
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

  selectNode(id: string): Signal<FlatNode | undefined> {
    return this.getOrCreateSignal(id).asReadonly();
  }

  selectNodeProp<T = unknown>(id: string, propKey: string): Signal<T | undefined> {
    const nodeSig = this.getOrCreateSignal(id);
    return computed(() => nodeSig()?.props[propKey] as T | undefined);
  }

  addNode(
    parentId: string | null,
    type: NodeType,
    props: Record<string, unknown> = {},
    index?: number
  ): string {
    this.recordHistory();

    const id = crypto.randomUUID();
    const newNode: FlatNode = { id, type, parentId, props, childIds: [] };
    this.getOrCreateSignal(id).set(newNode);

    if (parentId === null) {
      this._rootIds.update((ids) => this.insertAt(ids, id, index));
    } else {
      this.getOrCreateSignal(parentId).update((parent) =>
        parent
          ? { ...parent, childIds: this.insertAt(parent.childIds, id, index) }
          : parent
      );
    }

    this._lastChange.set({ action: 'add', nodeId: id, parentId });
    return id;
  }

  deleteNode(id: string) {
    const node = this.getOrCreateSignal(id)();
    if (!node) return;

    this.recordHistory();

    if (node.parentId === null) {
      this._rootIds.update((ids) => ids.filter((rid) => rid !== id));
    } else {
      this.getOrCreateSignal(node.parentId).update((parent) =>
        parent
          ? { ...parent, childIds: parent.childIds.filter((cid) => cid !== id) }
          : parent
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

    nodeSig.set({
      ...current,
      props: { ...current.props, [key]: value },
    });

    this._lastChange.set({ action: 'update', nodeId: id, parentId: current.parentId });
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
      const reorder = (ids: string[]) =>
        this.insertAt(
          ids.filter((id) => id !== nodeId),
          nodeId,
          targetIndex
        );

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
    if (stack.length === 0) return;

    const previousSnapshot = stack[stack.length - 1];
    this._undoStack.set(stack.slice(0, -1));
    this._redoStack.update((redo) => [...redo, this.exportToJson()]);

    this.restoreSnapshot(previousSnapshot);
    this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
  }

  redo() {
    const stack = this._redoStack();
    if (stack.length === 0) return;

    const nextSnapshot = stack[stack.length - 1];
    this._redoStack.set(stack.slice(0, -1));
    this._undoStack.update((undo) => [...undo, this.exportToJson()]);

    this.restoreSnapshot(nextSnapshot);
    this._lastChange.set({ action: 'restore', nodeId: 'root', parentId: null });
  }

  loadFromJson(tree: LayoutNodeJson[]) {
    this._undoStack.set([]);
    this._redoStack.set([]);
    this._lastChange.set(null);
    this.restoreSnapshot(tree);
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

  private recordHistory() {
    const snapshot = this.exportToJson();
    this._undoStack.update((stack) => [...stack.slice(-(MAX_HISTORY - 1)), snapshot]);
    this._redoStack.set([]);
  }

  private restoreSnapshot(tree: LayoutNodeJson[]) {
    this.nodeMap.clear();
    const roots: string[] = [];

    const walk = (node: LayoutNodeJson, parentId: string | null): string => {
      const id = node.id ?? crypto.randomUUID();
      const childIds = (node.widgets ?? []).map((child) => walk(child, id));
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
      const current:any = this.nodeMap.get(currentId)?.();
      if (!current) return false;
      if (current.parentId === ancestorId) return true;
      currentId = current.parentId;
    }
    return false; 
  }

  private insertAt(arr: string[], item: string, index?: number): string[] {
    if (index === undefined || index < 0 || index >= arr.length) {
      return [...arr, item];
    }
    return [...arr.slice(0, index), item, ...arr.slice(index)];
  }
}
