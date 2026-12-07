export type DttWidgetVariant =
  | 'kpi'
  | 'bar-chart'
  | 'stacked-bar'
  | 'line-chart'
  | 'area-chart'
  | 'donut-chart'
  | 'scatter-chart'
  | 'funnel-chart'
  | 'heatmap'
  | 'data-table'
  | 'pivot-grid'
  | 'kpi-grid';

export interface WidgetVariantDefinition {
  value: DttWidgetVariant;
  label: string;
  icon: string;
  isGrid?: boolean;
}

/**
 * Single source of truth for all chart and grid visualization types.
 * Add a new variant here to expose it in Builders and Edit Mode Switcher.
 */
export const DTT_WIDGET_VARIANTS: WidgetVariantDefinition[] = [
  { value: 'pivot-grid', label: 'Pivot Matrix Grid', icon: '◫', isGrid: true },
  { value: 'kpi-grid', label: 'Scorecard KPI Grid', icon: '▤', isGrid: true },
  { value: 'data-table', label: 'Data Grid Table', icon: '⊞', isGrid: true },
  { value: 'heatmap', label: 'Matrix Heatmap', icon: '▦' },
  { value: 'funnel-chart', label: 'Conversion Funnel', icon: '▼' },
  { value: 'scatter-chart', label: 'Scatter / XY Plot', icon: '⁙' },
  { value: 'stacked-bar', label: 'Grouped Column Chart', icon: '▊' },
  { value: 'area-chart', label: 'Area Trend Chart', icon: '◢' },
  { value: 'line-chart', label: 'Time-Series Line', icon: '╱' },
  { value: 'donut-chart', label: 'Pie / Donut Ring', icon: '◔' },
  { value: 'kpi', label: 'Big Number KPI', icon: '123' },
  { value: 'bar-chart', label: 'Bar Chart', icon: '▬' },
];

export function isGridVariant(variant: string): boolean {
  return DTT_WIDGET_VARIANTS.some((v) => v.value === variant && !!v.isGrid);
}
