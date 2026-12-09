import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, from, map, of } from 'rxjs';
import { INITIAL_DATASETS } from '../dtt-store/dtt-sample-data';
import { DTT_API_ENDPOINTS, DTT_STORAGE_KEYS } from '../dtt-store/dtt-storage.config';
import { DTT_FILTER_DEFINITIONS, DttDataRow, DttDataset, DttFieldItem } from '../dtt-store/dtt.model';

function jitterDatasetRows(ds: DttDataset): DttDataRow[] {
  return ds.rows.map((row) => {
    const next: DttDataRow = { ...row };
    for (const col of ds.columns) {
      if (col.type === 'number' && col.name !== 'daysAgo' && typeof next[col.name] === 'number') {
        const factor = 0.94 + Math.random() * 0.12;
        const val = Number(next[col.name]) * factor;
        next[col.name] = Number.isInteger(row[col.name]) ? Math.round(val) : Math.round(val * 10) / 10;
      }
    }
    return next;
  });
}

function cloneWithLiveTick(datasets: DttDataset[]): DttDataset[] {
  return datasets.map((ds) => ({
    ...ds,
    rows: jitterDatasetRows(ds),
  }));
}

export const mockLayoutInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.startsWith(DTT_API_ENDPOINTS.dashboards) && req.method === 'PUT') {
    localStorage.setItem(DTT_STORAGE_KEYS.sections, JSON.stringify(req.body));
    return of(new HttpResponse({ status: 200, body: { ok: true } })).pipe(delay(200));
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.dashboards) && req.method === 'GET') {
    const raw = localStorage.getItem(DTT_STORAGE_KEYS.sections);
    return of(new HttpResponse({ status: 200, body: raw ? JSON.parse(raw) : null })).pipe(delay(150));
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.widgetData) && req.method === 'GET') {
    const widgetId = req.params.get('widgetId') ?? '';
    const datasetId = req.params.get('datasetId');
    const ds = INITIAL_DATASETS.find((d) => d.id === datasetId) ?? INITIAL_DATASETS[0];
    return of(
      new HttpResponse({
        status: 200,
        body: { widgetId, datasetId: ds.id, rows: jitterDatasetRows(ds) },
      })
    ).pipe(delay(240));
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.widgetData) && req.method === 'POST') {
    const body = (req.body as { widgets?: { widgetId: string; datasetId?: string }[] }) ?? {};
    const widgetRows: Record<string, DttDataRow[]> = {};
    for (const w of body.widgets ?? []) {
      const ds = INITIAL_DATASETS.find((d) => d.id === w.datasetId) ?? INITIAL_DATASETS[0];
      widgetRows[w.widgetId] = jitterDatasetRows(ds);
    }
    return of(new HttpResponse({ status: 200, body: { widgetRows } })).pipe(delay(280));
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.datasets) && req.method === 'GET') {
    const datasetId = req.params.get('datasetId');
    const source = datasetId
      ? INITIAL_DATASETS.filter((d) => d.id === datasetId)
      : INITIAL_DATASETS;
    return of(new HttpResponse({ status: 200, body: cloneWithLiveTick(source) })).pipe(delay(250));
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.sections) && req.method === 'GET') {
    const rawSaved = localStorage.getItem(DTT_STORAGE_KEYS.savedSections);
    let saved = [];
    try {
      const parsed = rawSaved ? JSON.parse(rawSaved) : [];
      if (Array.isArray(parsed)) saved = parsed;
    } catch {
      saved = [];
    }
    return from(import('../dtt-store/dtt-palette-catalog.data')).pipe(
      map((mod) => new HttpResponse({ status: 200, body: { templates: mod.DEFAULT_SECTION_TEMPLATES, saved } })),
      delay(140)
    );
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.charts) && req.method === 'GET') {
    return from(import('../dtt-store/dtt-palette-catalog.data')).pipe(
      map((mod) => new HttpResponse({ status: 200, body: mod.DEFAULT_CHART_ITEMS })),
      delay(140)
    );
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.chartColumns) && req.method === 'GET') {
    const widgetId = req.params.get('widgetId') ?? '';
    const datasetId = req.params.get('datasetId');
    const widgetLabel = req.params.get('label') ?? widgetId;
    const ds = INITIAL_DATASETS.find((d) => d.id === datasetId) ?? INITIAL_DATASETS[0];
    const dsLabel = ds.label ?? ds.name;
    const columns: DttFieldItem[] = ds.columns
      .filter((col) => col.name !== 'id')
      .map((col) => {
        const seen = new Set<string | number>();
        for (const row of ds.rows) {
          const v = row[col.name];
          if (v !== undefined && v !== null && !seen.has(v)) {
            seen.add(v);
            if (seen.size >= 10) break;
          }
        }
        return {
          id: `chart-col-${widgetId}-${col.name}`,
          name: col.name,
          label: col.name,
          type: col.type,
          categoryLabel: col.type === 'number' ? 'Metric' : 'Dimension',
          datasetId: ds.id,
          datasetName: dsLabel,
          sampleValues: [...seen],
          widgetIds: [widgetId],
          chartNames: [widgetLabel],
          data: { source: 'chart-columns-api', widgetId, datasetId: ds.id, columnType: col.type },
        };
      });
    return of(
      new HttpResponse({
        status: 200,
        body: { widgetId, widgetLabel, datasetId: ds.id, columns },
      })
    ).pipe(delay(160));
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.filters) && req.method === 'GET') {
    return from(import('../dtt-store/dtt-palette-catalog.data')).pipe(
      map(
        (mod) =>
          new HttpResponse({
            status: 200,
            body: { definitions: DTT_FILTER_DEFINITIONS, presets: mod.DEFAULT_FILTER_PRESETS },
          })
      ),
      delay(120)
    );
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.sqlMetadata) && req.method === 'GET') {
    return from(import('../dtt-store/dtt-sql-metadata.json')).pipe(
      map((mod) => new HttpResponse({ status: 200, body: mod.default ?? mod })),
      delay(120)
    );
  }
  return next(req);
};
