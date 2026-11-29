export type AppModuleView = 'dashboards' | 'charts' | 'sqllab' | 'datasets';

export type NodeType = 'row' | 'column' | 'widget';
export type BiWidgetVariant =
  | 'kpi'
  | 'bar-chart'
  | 'line-chart'
  | 'donut-chart'
  | 'data-table'
  | 'header'
  | 'markdown';

export type BiMetric = 'revenue' | 'orders' | 'growth';
export type BiDimension = 'region' | 'category' | 'month';

export interface LayoutNodeJson {
  id?: string;
  type: NodeType;
  props?: Record<string, unknown>;
  widgets?: LayoutNodeJson[];
}

export interface FlatNode {
  id: string;
  type: NodeType;
  parentId: string | null;
  props: Record<string, unknown>;
  childIds: string[];
}

export interface NodeChangeEvent {
  action: 'add' | 'delete' | 'update' | 'move' | 'restore' | 'filter' | 'dashboard';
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
  | { source: 'palette-node'; type: NodeType; props: Record<string, unknown> }
  | { source: 'palette-filter'; filterKey: keyof BiFilterState; filterValue: string }
  | { source: 'canvas'; nodeId: string; type: NodeType };

export interface BiDashboard {
  id: string;
  name: string;
  published: boolean;
  filters: BiFilterState;
  layout: LayoutNodeJson[];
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
