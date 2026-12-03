export type AppModuleView = 'dashboards' | 'charts' | 'sqllab' | 'datasets';

export type NodeType = 'section' | 'header' | 'row' | 'column' | 'chart' | 'grid';

export type BiWidgetVariant =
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

export const BI_WIDGET_VARIANTS: { value: BiWidgetVariant; label: string; isGrid?: boolean }[] = [
  { value: 'kpi', label: 'Big Number KPI' },
  { value: 'bar-chart', label: 'Bar Chart' },
  { value: 'stacked-bar', label: 'Grouped Column Chart' },
  { value: 'line-chart', label: 'Time-Series Line' },
  { value: 'area-chart', label: 'Area Trend Chart' },
  { value: 'donut-chart', label: 'Pie / Donut Ring' },
  { value: 'scatter-chart', label: 'Scatter / XY Plot' },
  { value: 'funnel-chart', label: 'Conversion Funnel' },
  { value: 'heatmap', label: 'Matrix Heatmap' },
  { value: 'data-table', label: 'Data Grid Table', isGrid: true },
  { value: 'pivot-grid', label: 'Pivot Matrix Grid', isGrid: true },
  { value: 'kpi-grid', label: 'Scorecard KPI Grid', isGrid: true },
];

export type ColorPaletteId =
  | 'superset'
  | 'ocean'
  | 'sunset'
  | 'forest'
  | 'royal'
  | 'monochrome';

export interface BiColorPalette {
  id: ColorPaletteId;
  name: string;
  colors: string[];
}

export const BI_COLOR_PALETTES: BiColorPalette[] = [
  { id: 'superset', name: 'Superset Classic', colors: ['#20a7c9', '#7c3aed', '#059669', '#f59e0b', '#ec4899', '#14b8a6'] },
  { id: 'ocean', name: 'Ocean Breeze', colors: ['#0284c7', '#06b6d4', '#3b82f6', '#6366f1', '#0ea5e9', '#14b8a6'] },
  { id: 'sunset', name: 'Sunset Coral', colors: ['#f97316', '#ef4444', '#eab308', '#ec4899', '#f59e0b', '#fb7185'] },
  { id: 'forest', name: 'Emerald Forest', colors: ['#059669', '#10b981', '#84cc16', '#0d9488', '#22c55e', '#14b8a6'] },
  { id: 'royal', name: 'Royal Violet', colors: ['#7c3aed', '#a855f7', '#ec4899', '#6366f1', '#8b5cf6', '#d946ef'] },
  { id: 'monochrome', name: 'Slate Monochrome', colors: ['#334155', '#475569', '#64748b', '#94a3b8', '#0f172a', '#cbd5e1'] },
];

export function getPaletteColors(paletteId?: string): string[] {
  return (BI_COLOR_PALETTES.find((p) => p.id === paletteId) ?? BI_COLOR_PALETTES[0]).colors;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(32, 167, 201, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isGridVariant(variant: string): boolean {
  return variant === 'data-table' || variant === 'pivot-grid' || variant === 'kpi-grid';
}

export type BiMetric =
  | 'revenue'
  | 'orders'
  | 'growth'
  | 'spend'
  | 'leads'
  | 'conversions'
  | 'roiPct'
  | 'tickets'
  | 'resolved'
  | 'csatPct'
  | string;

export type BiDimension = 'region' | 'category' | 'month' | 'channel' | 'priority' | string;

export type FilterScopeLevel = 'dashboard' | 'section' | 'widget';

export interface ScopedFilterChip {
  id: string;
  key: keyof BiFilterState;
  value: string;
  label: string;
}

export interface LayoutProps {
  columnWidth?: number;
  widgetHeight?: number;
  datasetId?: string;
  variant?: BiWidgetVariant;
  metric?: BiMetric;
  secondaryMetric?: BiMetric;
  dimension?: BiDimension;
  columnDimension?: BiDimension;
  colorPalette?: ColorPaletteId;
  label?: string;
  [key: string]: unknown;
}

export interface LayoutNodeJson {
  type: NodeType;
  id: string;
  name: string;
  value?: string;
  layoutProps?: LayoutProps;
  widgets?: LayoutNodeJson[];
}

export interface FlatNode {
  id: string;
  type: NodeType;
  name: string;
  value?: string;
  parentId: string | null;
  layoutProps: LayoutProps;
  childIds: string[];
}

export interface NodeChangeEvent {
  action: 'add' | 'delete' | 'update' | 'move' | 'restore' | 'filter' | 'section';
  nodeId: string;
  parentId: string | null;
}

export interface BiFilterState {
  dateRange: '7d' | '30d' | '90d' | 'all';
  region: string;
  category: string;
  month: string;
  channel: string;
  priority: string;
  minValue: number;
  search: string;
}

export type DragPayload =
  | {
      source: 'palette-node';
      type: 'section' | 'column' | 'chart' | 'grid';
      name: string;
      layoutProps: LayoutProps;
      template?: LayoutNodeJson;
    }
  | { source: 'palette-filter'; filterKey: keyof BiFilterState; filterValue: string }
  | { source: 'canvas'; nodeId: string; type: NodeType };

export interface SavedWorkspacePayload {
  sections: LayoutNodeJson[];
  filters: BiFilterState;
  colorPalette?: ColorPaletteId;
  dashboardFilterChips?: ScopedFilterChip[];
  sectionFilterChips?: Record<string, ScopedFilterChip[]>;
  widgetFilterChips?: Record<string, ScopedFilterChip[]>;
}

export interface SalesRecord {
  id: string;
  month: string;
  daysAgo: number;
  region: 'North' | 'South' | 'East' | 'West';
  category: 'SaaS' | 'Cloud' | 'Services' | 'Hardware';
  channel?: string;
  revenue: number;
  orders: number;
  growthPct: number;
}

export type BiDataRow = Record<string, string | number>;

export interface BiDataset {
  id: string;
  name: string;
  label?: string;
  kind: 'physical' | 'virtual';
  sql?: string;
  primaryMetric?: string;
  defaultDimension?: string;
  columns: { name: string; type: 'string' | 'number' }[];
  rows: BiDataRow[];
}
