export type AppModuleView = 'dashboards' | 'charts' | 'sqllab' | 'datasets';

export type NodeType = 'section' | 'header' | 'row' | 'column' | 'chart' | 'grid';

export type BiWidgetVariant =
  | 'kpi'
  | 'bar-chart'
  | 'line-chart'
  | 'donut-chart'
  | 'data-table';

export type BiMetric = 'revenue' | 'orders' | 'growth';
export type BiDimension = 'region' | 'category' | 'month';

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
  variant?: BiWidgetVariant;
  metric?: BiMetric;
  dimension?: BiDimension;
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
  search: string;
}

export type DragPayload =
  | { source: 'palette-node'; type: 'section' | 'column' | 'chart' | 'grid'; name: string; layoutProps: LayoutProps; template?: LayoutNodeJson }
  | { source: 'palette-filter'; filterKey: keyof BiFilterState; filterValue: string }
  | { source: 'canvas'; nodeId: string; type: NodeType };

export interface SavedWorkspacePayload {
  sections: LayoutNodeJson[];
  filters: BiFilterState;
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
  revenue: number;
  orders: number;
  growthPct: number;
}

export interface BiDataset {
  id: string;
  name: string;
  kind: 'physical' | 'virtual';
  sql?: string;
  columns: { name: string; type: 'string' | 'number' }[];
  rows: Record<string, string | number>[];
}
