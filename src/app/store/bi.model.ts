export {
  BI_FILTER_DEFINITIONS,
  createDefaultFilters,
  type BiDataRow,
  type BiFilterState,
  type FilterDefinition,
  type FilterOption,
} from '../core/registries/filter.registry';
export {
  BI_COLOR_PALETTES,
  getPaletteColors,
  hexToRgba,
  type BiColorPalette,
  type ColorPaletteId,
} from '../core/registries/palette.registry';
export {
  BI_WIDGET_VARIANTS,
  isGridVariant,
  type BiWidgetVariant,
  type WidgetVariantDefinition,
} from '../core/registries/widget.registry';

import type { BiDataRow, BiFilterState } from '../core/registries/filter.registry';
import type { ColorPaletteId } from '../core/registries/palette.registry';
import type { BiWidgetVariant } from '../core/registries/widget.registry';

export type AppModuleView = 'dashboards' | 'charts' | 'sqllab' | 'datasets';

export type NodeType = 'section' | 'header' | 'row' | 'column' | 'chart' | 'grid';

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
