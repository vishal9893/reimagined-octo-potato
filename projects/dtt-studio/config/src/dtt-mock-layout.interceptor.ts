import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, from, map, of } from 'rxjs';
import {
  getDashboardsEndpoint,
  getDttStorageKey,
  getSqlMetadataEndpoint,
} from './dtt-storage.config';
import { DTT_STUDIO_CONFIG, loadDefaultSqlMetadata } from './dtt-studio.config';

export const dttMockLayoutInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(DTT_STUDIO_CONFIG);
  if (!config.useMockInterceptor) {
    return next(req);
  }

  const dashboardsUrl = getDashboardsEndpoint(config);
  const sqlMetadataUrl = getSqlMetadataEndpoint(config);
  const sectionsKey = getDttStorageKey(config, 'sections_v1');

  if (req.url.startsWith(dashboardsUrl) && req.method === 'PUT') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(sectionsKey, JSON.stringify(req.body));
    }
    return of(new HttpResponse({ status: 200, body: { ok: true } })).pipe(delay(200));
  }
  if (req.url.startsWith(dashboardsUrl) && req.method === 'GET') {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(sectionsKey) : null;
    return of(new HttpResponse({ status: 200, body: raw ? JSON.parse(raw) : null })).pipe(delay(150));
  }
  if (req.url.startsWith(sqlMetadataUrl) && req.method === 'GET') {
    if (config.sqlMetadata) {
      return of(new HttpResponse({ status: 200, body: config.sqlMetadata })).pipe(delay(120));
    }
    return from(loadDefaultSqlMetadata()).pipe(
      map((body) => new HttpResponse({ status: 200, body })),
      delay(120)
    );
  }
  return next(req);
};

export const mockLayoutInterceptor = dttMockLayoutInterceptor;
