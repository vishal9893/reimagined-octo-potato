import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import { dttMockLayoutInterceptor } from './dtt-mock-layout.interceptor';

export interface DttStudioConfig {
  /** Base API URL prefix (default: '/api'). */
  apiBaseUrl: string;
  /** Optional host route mount prefix (e.g. '/bi' when mounted at `{ path: 'bi', loadChildren: ... }`). Default: '' (root). */
  routeBase: string;
  /** Override dashboard save/load endpoint (default: `${apiBaseUrl}/dashboards`). */
  dashboardsEndpoint?: string;
  /** Override SQL metadata catalog endpoint (default: `${apiBaseUrl}/sql/metadata`). */
  sqlMetadataEndpoint?: string;
  /** Enable built-in mock HTTP interceptor for offline/demo usage (default: true). */
  useMockInterceptor: boolean;
  /** Register `provideHttpClient(withInterceptors([dttMockLayoutInterceptor]))` automatically (default: true). */
  registerHttpClient: boolean;
  /** Prefix for localStorage keys so host apps can isolate storage (default: 'angular21_superset_'). */
  storagePrefix: string;
  /** Default UI theme mode ('light' | 'dark'). */
  defaultTheme: 'light' | 'dark';
  /** Default chart/dashboard color palette ID. */
  defaultPalette: string;
  /** Whether DttThemeStore syncs CSS vars & data-theme attribute on documentElement (default: true). */
  applyRootThemeVars: boolean;
  /** Optional custom initial datasets injected by the host application. */
  initialDatasets?: unknown[];
  /** Optional custom default dashboard layout sections. */
  initialSections?: unknown[];
  /** Optional custom SQL database/table/dialect catalog overriding the bundled JSON. */
  sqlMetadata?: unknown;
}

export const DEFAULT_DTT_STUDIO_CONFIG: DttStudioConfig = {
  apiBaseUrl: '/api',
  routeBase: '',
  useMockInterceptor: true,
  registerHttpClient: true,
  storagePrefix: 'angular21_superset_',
  defaultTheme: 'light',
  defaultPalette: 'superset',
  applyRootThemeVars: true,
};

export const DTT_STUDIO_CONFIG = new InjectionToken<DttStudioConfig>('DTT_STUDIO_CONFIG', {
  providedIn: 'root',
  factory: () => DEFAULT_DTT_STUDIO_CONFIG,
});

export function buildDttRoute(
  config: Pick<DttStudioConfig, 'routeBase'>,
  ...segments: string[]
): string[] {
  const cleanBase = config.routeBase.replace(/^\/+|\/+$/g, '');
  if (!segments.length) {
    return [cleanBase ? `/${cleanBase}` : '/'];
  }
  return [cleanBase ? `/${cleanBase}/${segments[0]}` : `/${segments[0]}`, ...segments.slice(1)];
}

export function loadDefaultSqlMetadata(): Promise<unknown> {
  return import('./dtt-sql-metadata.json').then((m) => m.default ?? m);
}

/**
 * Configure and plug `dtt-studio` into any host Angular application.
 */
export function provideDttStudio(config?: Partial<DttStudioConfig>): EnvironmentProviders {
  const merged: DttStudioConfig = { ...DEFAULT_DTT_STUDIO_CONFIG, ...config };
  return makeEnvironmentProviders([
    { provide: DTT_STUDIO_CONFIG, useValue: merged },
    ...(merged.registerHttpClient
      ? [provideHttpClient(withInterceptors([dttMockLayoutInterceptor]))]
      : []),
  ]);
}
