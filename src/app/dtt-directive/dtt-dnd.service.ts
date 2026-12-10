import { Injectable, signal } from '@angular/core';

export interface DttDropZoneHandle<T = unknown> {
  readonly element: HTMLElement;
  canAccept: (payload: T) => boolean;
  setHovered: (over: boolean) => void;
  emitDrop: (payload: T) => void;
}

@Injectable({ providedIn: 'root' })
export class DttDndService<T = unknown> {
  private readonly _draggingPayload = signal<T | null>(null);
  readonly draggingPayload = this._draggingPayload.asReadonly();

  private readonly dropZones = new Map<HTMLElement, DttDropZoneHandle<T>>();
  private activeHoverZone: DttDropZoneHandle<T> | null = null;

  registerDropZone(handle: DttDropZoneHandle<T>): void {
    this.dropZones.set(handle.element, handle);
  }

  unregisterDropZone(element: HTMLElement): void {
    const existing = this.dropZones.get(element);
    if (existing && this.activeHoverZone === existing) {
      existing.setHovered(false);
      this.activeHoverZone = null;
    }
    this.dropZones.delete(element);
  }

  startDrag(payload: T): void {
    this.clearHover();
    this._draggingPayload.set(payload);
    if (typeof document !== 'undefined') {
      document.body.classList.add('dtt-dragging');
    }
  }

  updateDragPosition(clientX: number, clientY: number): DttDropZoneHandle<T> | null {
    const payload = this._draggingPayload();
    if (payload === null) {
      this.clearHover();
      return null;
    }

    const match = this.findTargetZone(clientX, clientY, payload);
    if (this.activeHoverZone !== match) {
      this.activeHoverZone?.setHovered(false);
      this.activeHoverZone = match;
      this.activeHoverZone?.setHovered(true);
    }
    return match;
  }

  completeDrop(clientX: number, clientY: number): boolean {
    const payload = this._draggingPayload();
    if (payload === null) {
      this.endDrag();
      return false;
    }

    const target = this.findTargetZone(clientX, clientY, payload);
    this.endDrag();
    if (!target) return false;
    target.emitDrop(payload);
    return true;
  }

  endDrag(): void {
    this.clearHover();
    this._draggingPayload.set(null);
    if (typeof document !== 'undefined') {
      document.body.classList.remove('dtt-dragging');
    }
  }

  private clearHover(): void {
    if (this.activeHoverZone) {
      this.activeHoverZone.setHovered(false);
      this.activeHoverZone = null;
    }
  }

  private findTargetZone(
    clientX: number,
    clientY: number,
    payload: T
  ): DttDropZoneHandle<T> | null {
    if (typeof document !== 'undefined' && typeof document.elementsFromPoint === 'function') {
      const stack = document.elementsFromPoint(clientX, clientY);
      for (const el of stack) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.closest('.cdk-drag-preview, .cdk-drag-placeholder')) {
          continue;
        }
        const zone = this.dropZones.get(el);
        if (zone && zone.canAccept(payload)) {
          return zone;
        }
      }
    }

    const hits: { zone: DttDropZoneHandle<T>; area: number }[] = [];
    for (const [el, zone] of this.dropZones) {
      if (!el.isConnected || !zone.canAccept(payload)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        hits.push({ zone, area: rect.width * rect.height });
      }
    }
    if (!hits.length) return null;

    hits.sort((a, b) => {
      if (a.zone.element.contains(b.zone.element)) return 1;
      if (b.zone.element.contains(a.zone.element)) return -1;
      return a.area - b.area;
    });
    return hits[0].zone;
  }
}
