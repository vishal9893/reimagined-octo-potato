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
  applyPaletteCssVars,
  getPaletteColors,
  hexToRgba,
  isValidPaletteId,
  type DttColorPalette,
  type ColorPaletteId,
} from '../dtt-core/dtt-registries/dtt-palette.registry';
export {
  DTT_WIDGET_VARIANTS,
  isGridVariant,
  type DttWidgetVariant,
  type WidgetVariantDefinition,
} from '../dtt-core/dtt-registries/dtt-widget.registry';
export {
  AUTO_REFRESH_OPTIONS,
  DEFAULT_COLUMN_SPAN,
  DTT_NODE_PROP_DEFINITIONS,
  HEIGHT_UNIT_PX,
  buildWidgetLayoutProps,
  clampColumnSpan,
  getEditableHeaderProps,
  getInspectorProps,
  getNodePropDefinition,
  resolveWidgetConfig,
  shouldDeleteNodeProp,
  toWidgetHeightPx,
  type DttDimension,
  type DttMetric,
  type DttNodePropDefinition,
  type DttNodePropEditorType,
  type LayoutProps,
  type ResolvedWidgetConfig,
} from '../dtt-core/dtt-registries/dtt-node-props.registry';
export {
  resolveNextDrillDimension,
  type DttDrillStep,
  type DttFilterScopeLevel,
  type ScopedFilterChip,
} from '../dtt-core/dtt-utils/dtt-scoped-filters.util';

import type { DttDataRow, DttFilterState } from '../dtt-core/dtt-registries/dtt-filter.registry';
import type { DttNodeType, LayoutProps } from '../dtt-core/dtt-registries/dtt-node-props.registry';
import type { ColorPaletteId } from '../dtt-core/dtt-registries/dtt-palette.registry';
import type { ScopedFilterChip } from '../dtt-core/dtt-utils/dtt-scoped-filters.util';

export type AppModuleView = 'dashboards' | 'charts' | 'sqllab' | 'datasets';
export type NodeType = DttNodeType;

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

export interface DttWidgetSummary {
  id: string;
  type: 'chart' | 'grid';
  label: string;
  datasetId?: string;
}

export interface DttWidgetChangeEvent {
  added: DttWidgetSummary[];
  removed: DttWidgetSummary[];
  action: NodeChangeEvent['action'];
  timestamp: number;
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

export interface DttPaletteBlock {
  id: string;
  type: 'section' | 'column' | 'chart' | 'grid';
  icon?: string;
  label: string;
  desc: string;
  layoutProps: LayoutProps;
  template?: LayoutNodeJson;
}

export interface DttFilterPreset {
  id: string;
  label: string;
  key: keyof DttFilterState;
  value: string;
  custom?: boolean;
}
