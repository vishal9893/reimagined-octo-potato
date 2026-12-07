import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, of } from 'rxjs';
import sqlMetadataJson from '../dtt-store/dtt-sql-metadata.json';
import { DTT_API_ENDPOINTS, DTT_STORAGE_KEYS } from '../dtt-store/dtt-storage.config';

export const mockLayoutInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.startsWith(DTT_API_ENDPOINTS.dashboards) && req.method === 'PUT') {
    localStorage.setItem(DTT_STORAGE_KEYS.sections, JSON.stringify(req.body));
    return of(new HttpResponse({ status: 200, body: { ok: true } })).pipe(delay(200));
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.dashboards) && req.method === 'GET') {
    const raw = localStorage.getItem(DTT_STORAGE_KEYS.sections);
    return of(new HttpResponse({ status: 200, body: raw ? JSON.parse(raw) : null })).pipe(delay(150));
  }
  if (req.url.startsWith(DTT_API_ENDPOINTS.sqlMetadata) && req.method === 'GET') {
    return of(new HttpResponse({ status: 200, body: sqlMetadataJson })).pipe(delay(120));
  }
  return next(req);
};
