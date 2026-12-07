import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, Signal, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, EMPTY, filter, finalize, switchMap, tap } from 'rxjs';
import { DTT_STUDIO_CONFIG, getDashboardsEndpoint } from 'dtt-studio/config';
import { DashboardCatalogStore } from './dtt-catalog.store';
import { LayoutNodeJson, NodeChangeEvent, SavedWorkspacePayload } from './dtt.model';

export interface WorkspaceSaveContext {
  dashboardId: string | null;
  dashboardTitle: string;
  payload: SavedWorkspacePayload;
  onPersisted?: () => void;
}

export function hasAnyWidgetInNodes(nodes: LayoutNodeJson[]): boolean {
  for (const n of nodes) {
    if (n.type === 'chart' || n.type === 'grid') return true;
    if (n.widgets?.length && hasAnyWidgetInNodes(n.widgets)) return true;
  }
  return false;
}

@Injectable({ providedIn: 'root' })
export class DttPersistenceStore {
  private readonly http = inject(HttpClient);
  private readonly catalog = inject(DashboardCatalogStore);
  private readonly config = inject(DTT_STUDIO_CONFIG);

  private readonly _isSaving = signal(false);
  private readonly _lastSavedAt = signal<string | null>(null);
  private readonly _saveError = signal<string | null>(null);

  readonly isSaving = this._isSaving.asReadonly();
  readonly lastSavedAt = this._lastSavedAt.asReadonly();
  readonly saveError = this._saveError.asReadonly();

  bindAutoSave(changeSignal: Signal<NodeChangeEvent | null>, getContext: () => WorkspaceSaveContext): void {
    toObservable(changeSignal)
      .pipe(
        filter((e): e is NodeChangeEvent => e !== null),
        debounceTime(800),
        tap(() => {
          this._isSaving.set(true);
          this._saveError.set(null);
        }),
        switchMap(() => {
          const ctx = getContext();
          if (ctx.dashboardId && !this.canPersistDashboard(ctx.dashboardId, ctx.payload)) {
            this._isSaving.set(false);
            return EMPTY;
          }
          if (ctx.dashboardId) {
            this.catalog.saveDashboard(ctx.dashboardId, ctx.payload, ctx.dashboardTitle);
            ctx.onPersisted?.();
          }
          return this.putWorkspace(ctx.dashboardId, ctx.payload, 'Auto-save failed.');
        })
      )
      .subscribe();
  }

  saveNow(ctx: WorkspaceSaveContext): SavedWorkspacePayload {
    if (ctx.dashboardId && !this.canPersistDashboard(ctx.dashboardId, ctx.payload)) {
      this._saveError.set('Add at least one chart or grid before saving.');
      return ctx.payload;
    }
    if (ctx.dashboardId) {
      this.catalog.saveDashboard(ctx.dashboardId, ctx.payload, ctx.dashboardTitle);
      ctx.onPersisted?.();
    }
    this._isSaving.set(true);
    this._saveError.set(null);
    this.putWorkspace(ctx.dashboardId, ctx.payload, 'Save failed.').subscribe();
    return ctx.payload;
  }

  clearStatus(): void {
    this._lastSavedAt.set(null);
    this._saveError.set(null);
  }

  canPersistDashboard(dashId: string, payload: SavedWorkspacePayload): boolean {
    if (this.catalog.getById(dashId)) return true;
    return hasAnyWidgetInNodes(payload.sections);
  }

  private putWorkspace(dashId: string | null, payload: SavedWorkspacePayload, fallbackError: string) {
    const base = getDashboardsEndpoint(this.config);
    const url = dashId ? `${base}/${dashId}` : base;
    return this.http.put<void>(url, payload).pipe(
      tap(() => this._lastSavedAt.set(new Date().toLocaleTimeString())),
      catchError((err: HttpErrorResponse) => {
        this._saveError.set(err.error?.message || fallbackError);
        return EMPTY;
      }),
      finalize(() => this._isSaving.set(false))
    );
  }
}
