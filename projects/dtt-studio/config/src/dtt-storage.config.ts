import type { DttStudioConfig } from './dtt-studio.config';

export const DTT_STORAGE_KEYS = {
  catalog: 'angular21_superset_dashboards_v1',
  sections: 'angular21_superset_sections_v1',
  published: 'angular21_superset_published_v1',
  theme: 'angular21_superset_theme',
  palette: 'angular21_superset_palette_v1',
} as const;

export const DTT_API_ENDPOINTS = {
  dashboards: '/api/dashboards',
  sqlMetadata: '/api/sql/metadata',
} as const;

export function getDttStorageKey(
  config: Pick<DttStudioConfig, 'storagePrefix'>,
  suffix: 'dashboards_v1' | 'sections_v1' | 'published_v1' | 'theme' | 'palette_v1'
): string {
  return `${config.storagePrefix}${suffix}`;
}

export function getDashboardsEndpoint(config: DttStudioConfig): string {
  return config.dashboardsEndpoint ?? `${config.apiBaseUrl}/dashboards`;
}

export function getSqlMetadataEndpoint(config: DttStudioConfig): string {
  return config.sqlMetadataEndpoint ?? `${config.apiBaseUrl}/sql/metadata`;
}
