import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DttDndService<T = unknown> {
  private readonly _draggingPayload = signal<T | null>(null);
  readonly draggingPayload = this._draggingPayload.asReadonly();

  startDrag(payload: T) {
    this._draggingPayload.set(payload);
  }

  endDrag() {
    this._draggingPayload.set(null);
  }
}
