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
  type ScopedChipOptions,
  type ScopedFilterChip,
} from '../dtt-core/dtt-utils/dtt-scoped-filters.util';

import type { DttDataRow, DttFilterState } from '../dtt-core/dtt-registries/dtt-filter.registry';
import type { DttNodeType, LayoutProps } from '../dtt-core/dtt-registries/dtt-node-props.registry';
import type { ColorPaletteId } from '../dtt-core/dtt-registries/dtt-palette.registry';
import type { DttFilterScopeLevel, ScopedFilterChip } from '../dtt-core/dtt-utils/dtt-scoped-filters.util';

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

export interface DttFieldItem<TData = Record<string, unknown>> {
  id: string;
  name: string;
  label: string;
  type: 'string' | 'number';
  categoryLabel?: 'Dimension' | 'Metric';
  datasetId: string;
  datasetName: string;
  sampleValues: (string | number)[];
  widgetIds?: string[];
  chartNames?: string[];
  custom?: boolean;
  data?: TData;
}

export interface DttChartColumnFilterGroup {
  widgetId: string;
  widgetLabel: string;
  datasetId: string;
  columns: DttFieldItem[];
  isLoading?: boolean;
  error?: string | null;
}

export type DragPayload =
  | {
      source: 'palette-node';
      type: 'section' | 'column' | 'chart' | 'grid';
      name: string;
      layoutProps: LayoutProps;
      template?: LayoutNodeJson;
    }
  | {
      source: 'palette-filter';
      filterKey: string;
      filterValue: string;
      fieldType?: 'string' | 'number';
      datasetId?: string;
      data?: Record<string, unknown>;
    }
  | {
      source: 'palette-field';
      field: DttFieldItem;
      defaultValue?: string;
      data?: Record<string, unknown>;
    }
  | {
      source: 'scoped-filter';
      chip: ScopedFilterChip;
      fromLevel: DttFilterScopeLevel;
      fromTargetId?: string;
    }
  | { source: 'canvas'; nodeId: string; type: NodeType };

export function isFilterDragPayload(p: DragPayload | null | undefined): boolean {
  return (
    p?.source === 'palette-filter' ||
    p?.source === 'palette-field' ||
    p?.source === 'scoped-filter'
  );
}

export function isNodeDragPayload(
  p: DragPayload | null | undefined
): p is
  | Extract<DragPayload, { source: 'palette-node' }>
  | Extract<DragPayload, { source: 'canvas' }> {
  return p?.source === 'palette-node' || p?.source === 'canvas';
}

export function resolveFieldDefaultFilterValue(field: DttFieldItem): string {
  const sample = field.sampleValues[0];
  if (sample === undefined || sample === null || sample === '') return 'all';
  if (field.type === 'number') return `>= ${sample}`;
  return String(sample);
}

export function extractFilterDropData(p: DragPayload): {
  key: string;
  value: string;
  fieldType?: 'string' | 'number';
  datasetId?: string;
  data?: Record<string, unknown>;
} | null {
  if (p.source === 'palette-filter') {
    return {
      key: p.filterKey,
      value: p.filterValue,
      fieldType: p.fieldType,
      datasetId: p.datasetId,
      data: p.data,
    };
  }
  if (p.source === 'palette-field') {
    return {
      key: p.field.name,
      value: p.defaultValue ?? resolveFieldDefaultFilterValue(p.field),
      fieldType: p.field.type,
      datasetId: p.field.datasetId,
      data: {
        ...(p.field.data ?? {}),
        ...(p.data ?? {}),
        fromField: p.field.name,
        sampleValues: p.field.sampleValues,
      },
    };
  }
  if (p.source === 'scoped-filter') {
    return {
      key: p.chip.key,
      value: p.chip.value,
      fieldType: p.chip.fieldType,
      datasetId: p.chip.datasetId,
      data: p.chip.data,
    };
  }
  return null;
}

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

export interface DttFilterPreset<TData = Record<string, unknown>> {
  id: string;
  label: string;
  key: string;
  value: string;
  fieldType?: 'string' | 'number';
  datasetId?: string;
  custom?: boolean;
  data?: TData;
}
