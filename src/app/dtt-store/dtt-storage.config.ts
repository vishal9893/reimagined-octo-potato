/**
 * Single source of truth for storage keys and API endpoints used across
 * Studio, Catalog, Publish, Theme, and Mock HTTP Interceptor.
 */
export const DTT_STORAGE_KEYS = {
  catalog: 'angular21_superset_dashboards_v1',
  sections: 'angular21_superset_sections_v1',
  savedSections: 'angular21_superset_saved_sections_v1',
  published: 'angular21_superset_published_v1',
  theme: 'angular21_superset_theme',
  palette: 'angular21_superset_palette_v1',
} as const;

export const DTT_API_ENDPOINTS = {
  dashboards: '/api/dashboards',
  datasets: '/api/datasets',
  widgetData: '/api/widget-data',
  sqlMetadata: '/api/sql/metadata',
  sections: '/api/sections',
  charts: '/api/charts',
  chartColumns: '/api/chart-columns',
  filters: '/api/filters',
} as const;
