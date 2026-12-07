export {
  DTT_FILTER_DEFINITIONS,
  createDefaultFilters,
  type DttDataRow,
  type DttFilterState,
  type DttFilterDefinition,
  type DttFilterOption,
} from '../dtt-core/dtt-registries/dtt-filter.registry';
export {
  DTT_COLOR_PALETTES,
  getPaletteColors,
  hexToRgba,
  type DttColorPalette,
  type ColorPaletteId,
} from '../dtt-core/dtt-registries/dtt-palette.registry';
export {
  DTT_WIDGET_VARIANTS,
  isGridVariant,
  type DttWidgetVariant,
  type WidgetVariantDefinition,
} from '../dtt-core/dtt-registries/dtt-widget.registry';

import type { DttDataRow, DttFilterState } from '../dtt-core/dtt-registries/dtt-filter.registry';
import type { ColorPaletteId } from '../dtt-core/dtt-registries/dtt-palette.registry';
import type { DttWidgetVariant } from '../dtt-core/dtt-registries/dtt-widget.registry';

export type AppModuleView = 'dashboards' | 'charts' | 'sqllab' | 'datasets';

export type NodeType = 'section' | 'header' | 'row' | 'column' | 'chart' | 'grid';

export type DttMetric =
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

export type DttDimension = 'region' | 'category' | 'month' | 'channel' | 'priority' | string;

export type DttFilterScopeLevel = 'dashboard' | 'section' | 'widget';

export interface ScopedFilterChip {
  id: string;
  key: keyof DttFilterState;
  value: string;
  label: string;
}

export interface LayoutProps {
  columnWidth?: number;
  widgetHeight?: number;
  datasetId?: string;
  variant?: DttWidgetVariant;
  metric?: DttMetric;
  secondaryMetric?: DttMetric;
  dimension?: DttDimension;
  columnDimension?: DttDimension;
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

export type DragPayload =
  | {
      source: 'palette-node';
      type: 'section' | 'column' | 'chart' | 'grid';
      name: string;
      layoutProps: LayoutProps;
      template?: LayoutNodeJson;
    }
  | { source: 'palette-filter'; filterKey: keyof DttFilterState; filterValue: string }
  | { source: 'canvas'; nodeId: string; type: NodeType };

export interface SavedWorkspacePayload {
  sections: LayoutNodeJson[];
  filters: DttFilterState;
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

export interface DttDataset {
  id: string;
  name: string;
  label?: string;
  kind: 'physical' | 'virtual';
  sql?: string;
  primaryMetric?: string;
  defaultDimension?: string;
  columns: { name: string; type: 'string' | 'number' }[];
  rows: DttDataRow[];
}
