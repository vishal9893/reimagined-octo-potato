import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, Injector, inject, signal } from '@angular/core';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { generateId } from '../dtt-core/dtt-utils/dtt-id-generator.util';
import { executeSqlQuery } from '../dtt-core/dtt-utils/dtt-sql-engine.util';
import { INITIAL_DATASETS } from './dtt-sample-data';
import { DttSqlCatalogStore } from './dtt-sql-catalog.store';
import { DTT_API_ENDPOINTS } from './dtt-storage.config';
import { DttDataRow, DttDataset } from './dtt.model';

export interface WidgetDataRef {
  widgetId: string;
  datasetId?: string;
}

@Injectable({ providedIn: 'root' })
export class DttDatasetStore {
  private readonly http = inject(HttpClient);
  private readonly injector = inject(Injector);
  private readonly _datasets = signal<DttDataset[]>(INITIAL_DATASETS);
  /** Isolated per-widget row store so refreshing one widget never mutates another widget's data. */
  private readonly _widgetRowsMap = signal<Record<string, DttDataRow[]>>({});
  private readonly _isRefreshing = signal(false);
  private readonly _refreshingWidgetIds = signal<Set<string>>(new Set());
  private readonly _lastRefreshedAt = signal<string | null>(null);
  private readonly _widgetRefreshedAt = signal<Record<string, string>>({});
  private readonly _refreshError = signal<string | null>(null);

  readonly datasets = this._datasets.asReadonly();
  readonly widgetRowsMap = this._widgetRowsMap.asReadonly();
  readonly isRefreshing = this._isRefreshing.asReadonly();
  readonly refreshingWidgetIds = this._refreshingWidgetIds.asReadonly();
  readonly lastRefreshedAt = this._lastRefreshedAt.asReadonly();
  readonly widgetRefreshedAt = this._widgetRefreshedAt.asReadonly();
  readonly refreshError = this._refreshError.asReadonly();

  clearRefreshError(): void {
    this._refreshError.set(null);
  }

  getDatasetById(datasetId?: string): DttDataset {
    const list = this._datasets();
    return list.find((d) => d.id === datasetId) ?? list[0];
  }

  /** Returns isolated widget-specific rows when available, or falls back to the base dataset rows. */
  getRowsForWidget(datasetId?: string, widgetId?: string): { dataset: DttDataset; rows: DttDataRow[] } {
    const dataset = this.getDatasetById(datasetId);
    const customRows = widgetId ? this._widgetRowsMap()[widgetId] : undefined;
    return {
      dataset,
      rows: customRows ?? dataset.rows,
    };
  }

  isWidgetRefreshing(widgetId: string): boolean {
    return this._isRefreshing() || this._refreshingWidgetIds().has(widgetId);
  }

  clearWidgetData(widgetId: string): void {
    this._widgetRowsMap.update((map) => {
      if (!(widgetId in map)) return map;
      const { [widgetId]: _, ...rest } = map;
      return rest;
    });
    this._widgetRefreshedAt.update((map) => {
      if (!(widgetId in map)) return map;
      const { [widgetId]: _, ...rest } = map;
      return rest;
    });
  }

  /** Refreshes physical datasets, re-executes SQL-backed virtual datasets, and updates each widget separately. */
  refreshAllDatasets(widgets: WidgetDataRef[] = []): void {
    if (this._isRefreshing()) return;
    this._isRefreshing.set(true);
    this._refreshError.set(null);

    const physicalWidgets = widgets.filter(
      (w) => this.getDatasetById(w.datasetId).kind !== 'virtual'
    );
    const virtualWidgets = widgets.filter(
      (w) => this.getDatasetById(w.datasetId).kind === 'virtual'
    );

    const dsReq$ = this.http.get<DttDataset[]>(DTT_API_ENDPOINTS.datasets).pipe(catchError(() => of(null)));
    const batchReq$ = physicalWidgets.length
      ? this.http
          .post<{ widgetRows: Record<string, DttDataRow[]> }>(DTT_API_ENDPOINTS.widgetData, {
            widgets: physicalWidgets,
          })
          .pipe(catchError(() => of(null)))
      : of(null);

    forkJoin({ datasets: dsReq$, batch: batchReq$ })
      .pipe(finalize(() => this._isRefreshing.set(false)))
      .subscribe(({ datasets, batch }) => {
        if (datasets === null || (physicalWidgets.length > 0 && batch === null)) {
          this._refreshError.set('Failed to refresh dashboard data from server.');
          return;
        }
        const now = new Date().toLocaleTimeString();
        if (datasets?.length) {
          this.mergePhysicalDatasets(datasets);
        }
        if (batch?.widgetRows) {
          this._widgetRowsMap.update((map) => ({ ...map, ...batch.widgetRows }));
          this._widgetRefreshedAt.update((map) => {
            const next = { ...map };
            for (const w of physicalWidgets) next[w.widgetId] = now;
            return next;
          });
        }
        for (const vw of virtualWidgets) {
          const rows = this.recomputeVirtualDatasetRows(this.getDatasetById(vw.datasetId));
          this._widgetRowsMap.update((map) => ({ ...map, [vw.widgetId]: rows }));
          this._widgetRefreshedAt.update((map) => ({ ...map, [vw.widgetId]: now }));
        }
        this._lastRefreshedAt.set(now);
      });
  }

  /** Refreshes data strictly for a single widget (re-running SQL for SQL-backed virtual datasets). */
  refreshWidgetData(widgetId: string, datasetId?: string): void {
    const resolvedDs = this.getDatasetById(datasetId);
    if (!resolvedDs) return;

    this._refreshError.set(null);
    this._refreshingWidgetIds.update((set) => {
      const next = new Set(set);
      next.add(widgetId);
      return next;
    });

    if (resolvedDs.kind === 'virtual') {
      const nextRows = this.recomputeVirtualDatasetRows(resolvedDs);
      this._datasets.update((list) =>
        list.map((d) => (d.id === resolvedDs.id ? { ...d, rows: nextRows } : d))
      );
      this._widgetRowsMap.update((map) => ({ ...map, [widgetId]: nextRows }));
      this._widgetRefreshedAt.update((m) => ({
        ...m,
        [widgetId]: new Date().toLocaleTimeString(),
      }));
      this._refreshingWidgetIds.update((set) => {
        const next = new Set(set);
        next.delete(widgetId);
        return next;
      });
      return;
    }

    const params = new HttpParams()
      .set('widgetId', widgetId)
      .set('datasetId', resolvedDs.id);

    this.http
      .get<{ widgetId: string; datasetId: string; rows: DttDataRow[] }>(
        DTT_API_ENDPOINTS.widgetData,
        { params }
      )
      .pipe(
        catchError(() => of(null)),
        finalize(() => {
          this._refreshingWidgetIds.update((set) => {
            const next = new Set(set);
            next.delete(widgetId);
            return next;
          });
        })
      )
      .subscribe((res) => {
        if (!res?.rows) {
          this._refreshError.set(`Failed to refresh widget #${widgetId}.`);
          return;
        }
        this._widgetRowsMap.update((map) => ({ ...map, [widgetId]: res.rows }));
        this._widgetRefreshedAt.update((m) => ({
          ...m,
          [widgetId]: new Date().toLocaleTimeString(),
        }));
      });
  }

  saveVirtualDataset(name: string, sql: string, rows: Record<string, string | number>[]): void {
    const cols = rows.length
      ? Object.keys(rows[0]).map((k) => ({
          name: k,
          type: (typeof rows[0][k] === 'number' ? 'number' : 'string') as 'string' | 'number',
        }))
      : [];

    const firstNum = cols.find((c) => c.type === 'number')?.name ?? 'revenue';
    const firstStr = cols.find((c) => c.type === 'string')?.name ?? 'region';

    this._datasets.update((list) => [
      ...list,
      {
        id: generateId(),
        name: name.trim() || `virtual_dataset_${list.length + 1}`,
        label: name.trim() || `Virtual Dataset ${list.length + 1}`,
        kind: 'virtual',
        sql,
        primaryMetric: firstNum,
        defaultDimension: firstStr,
        columns: cols,
        rows,
      },
    ]);
  }

  private recomputeVirtualDatasetRows(ds: DttDataset): DttDataRow[] {
    if (!ds.sql) return ds.rows.map((r) => ({ ...r }));
    const sqlCatalog = this.injector.get(DttSqlCatalogStore);
    const exec = executeSqlQuery(ds.sql, sqlCatalog);
    return !exec.errorMsg && exec.rows.length ? exec.rows : ds.rows.map((r) => ({ ...r }));
  }

  private mergePhysicalDatasets(freshList: DttDataset[]): void {
    const byId = new Map(freshList.map((d) => [d.id, d]));
    this._datasets.update((current) =>
      current.map((ds) => byId.get(ds.id) ?? ds)
    );
  }
}
