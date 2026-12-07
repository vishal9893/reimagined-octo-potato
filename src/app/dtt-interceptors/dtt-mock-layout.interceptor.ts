import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, of } from 'rxjs';

const STORAGE_KEY = 'angular21_superset_sections_v1';

export const mockLayoutInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.startsWith('/api/dashboards') && req.method === 'PUT') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(req.body));
    return of(new HttpResponse({ status: 200, body: { ok: true } })).pipe(delay(200));
  }
  if (req.url.startsWith('/api/dashboards') && req.method === 'GET') {
    const raw = localStorage.getItem(STORAGE_KEY);
    return of(new HttpResponse({ status: 200, body: raw ? JSON.parse(raw) : null })).pipe(delay(150));
  }
  return next(req);
};
