import type { DttWidgetVariant } from './dtt-widget.registry';
import type { ColorPaletteId } from './dtt-palette.registry';

export type DttNodeType = 'section' | 'header' | 'row' | 'column' | 'chart' | 'grid';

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

export type DttNodePropEditorType = 'text' | 'number' | 'variant' | 'palette' | 'select';

export interface DttNodePropDefinition<K extends keyof LayoutProps & string = keyof LayoutProps & string> {
  key: K;
  label: string;
  appliesTo: readonly DttNodeType[];
  editorType: DttNodePropEditorType;
  defaultValue: LayoutProps[K];
  showInEditHeader?: boolean;
  deleteWhenEmpty?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  options?: readonly { value: string | number; label: string }[];
}

export const HEIGHT_UNIT_PX = 40;
export const DEFAULT_COLUMN_SPAN = 6;

/**
 * SINGLE SOURCE OF TRUTH FOR NODE & WIDGET PROPERTIES
 * ---------------------------------------------------
 * To add a new property (e.g. `subtitle`, `decimals`, `refreshSeconds`),
 * add its metadata entry here (and add it to `LayoutProps` above for TypeScript typing).
 *
 * Everything automatically picks it up:
 * - Store normalization & deletion (`deleteWhenEmpty`)
 * - Edit-mode header controls in `dtt-layout-node` (`showInEditHeader: true`)
 * - Resolved defaults across `dtt-widget-renderer`, `dtt-layout-node`, and `dtt-publish-node`
 */
export const DTT_NODE_PROP_DEFINITIONS: readonly DttNodePropDefinition[] = [
  {
    key: 'label',
    label: 'Widget Title',
    appliesTo: ['chart', 'grid', 'section'],
    editorType: 'text',
    defaultValue: 'Untitled Chart',
    showInEditHeader: true,
    placeholder: 'Title...',
  },
  {
    key: 'variant',
    label: 'Visualization Type',
    appliesTo: ['chart', 'grid'],
    editorType: 'variant',
    defaultValue: 'bar-chart',
    showInEditHeader: true,
  },
  {
    key: 'colorPalette',
    label: 'Color Palette',
    appliesTo: ['chart', 'grid'],
    editorType: 'palette',
    defaultValue: undefined,
    showInEditHeader: true,
    deleteWhenEmpty: true,
  },
  {
    key: 'datasetId',
    label: 'Dataset',
    appliesTo: ['chart', 'grid'],
    editorType: 'text',
    defaultValue: 'ds-sales',
  },
  {
    key: 'metric',
    label: 'Primary Metric',
    appliesTo: ['chart', 'grid'],
    editorType: 'text',
    defaultValue: 'revenue',
  },
  {
    key: 'secondaryMetric',
    label: 'Secondary Metric',
    appliesTo: ['chart', 'grid'],
    editorType: 'text',
    defaultValue: undefined,
    deleteWhenEmpty: true,
  },
  {
    key: 'dimension',
    label: 'Dimension (X / Group By)',
    appliesTo: ['chart', 'grid'],
    editorType: 'text',
    defaultValue: 'region',
  },
  {
    key: 'columnDimension',
    label: 'Column Dimension',
    appliesTo: ['chart', 'grid'],
    editorType: 'text',
    defaultValue: 'category',
  },
  {
    key: 'columnWidth',
    label: 'Column Width (1-12)',
    appliesTo: ['column'],
    editorType: 'number',
    defaultValue: DEFAULT_COLUMN_SPAN,
    min: 1,
    max: 12,
  },
  {
    key: 'widgetHeight',
    label: 'Widget Height',
    appliesTo: ['chart', 'grid'],
    editorType: 'number',
    defaultValue: undefined,
    deleteWhenEmpty: true,
  },
];

const PROP_DEF_MAP = new Map<string, DttNodePropDefinition>(
  DTT_NODE_PROP_DEFINITIONS.map((def) => [def.key, def])
);

export function getNodePropDefinition(key: string): DttNodePropDefinition | undefined {
  return PROP_DEF_MAP.get(key);
}

export function getEditableHeaderProps(nodeType: DttNodeType): DttNodePropDefinition[] {
  return DTT_NODE_PROP_DEFINITIONS.filter(
    (def) => def.showInEditHeader && def.appliesTo.includes(nodeType)
  );
}

export function shouldDeleteNodeProp(key: string, value: unknown): boolean {
  const def = PROP_DEF_MAP.get(key);
  if (!def?.deleteWhenEmpty) return false;
  return value === '' || value === null || value === undefined;
}

export function toWidgetHeightPx(widgetHeight?: number): number {
  if (!widgetHeight) return 0;
  const val = Number(widgetHeight);
  return val > 30 ? val : val * HEIGHT_UNIT_PX;
}

export function clampColumnSpan(width?: unknown): number {
  return Math.min(12, Math.max(1, Number(width ?? DEFAULT_COLUMN_SPAN)));
}

export interface ResolvedWidgetConfig {
  datasetId: string | undefined;
  variant: DttWidgetVariant;
  metric: string;
  secondaryMetric: string | undefined;
  dimension: string;
  columnDimension: string;
  colorPalette: string | undefined;
  label: string;
}

export function resolveWidgetConfig(
  props?: LayoutProps | null,
  nodeType?: DttNodeType,
  fallbackPalette?: string
): ResolvedWidgetConfig {
  const defaultVariant: DttWidgetVariant = nodeType === 'grid' ? 'data-table' : 'bar-chart';
  return {
    datasetId: typeof props?.datasetId === 'string' ? props.datasetId : undefined,
    variant: (props?.variant as DttWidgetVariant) ?? defaultVariant,
    metric: typeof props?.metric === 'string' && props.metric ? props.metric : 'revenue',
    secondaryMetric:
      typeof props?.secondaryMetric === 'string' && props.secondaryMetric
        ? props.secondaryMetric
        : undefined,
    dimension: typeof props?.dimension === 'string' && props.dimension ? props.dimension : 'region',
    columnDimension:
      typeof props?.columnDimension === 'string' && props.columnDimension
        ? props.columnDimension
        : 'category',
    colorPalette:
      typeof props?.colorPalette === 'string' && props.colorPalette
        ? props.colorPalette
        : fallbackPalette,
    label: typeof props?.label === 'string' && props.label ? props.label : 'Untitled Chart',
  };
}

export function buildWidgetLayoutProps(params: {
  datasetId: string;
  label: string;
  variant: DttWidgetVariant;
  metric: DttMetric;
  dimension: DttDimension;
  colorPalette?: ColorPaletteId | '';
  isGrid: boolean;
}): LayoutProps {
  return {
    datasetId: params.datasetId,
    label: params.label.trim() || 'Untitled Chart',
    variant: params.variant,
    metric: params.metric,
    dimension: params.dimension,
    ...(params.colorPalette ? { colorPalette: params.colorPalette } : {}),
    ...(params.isGrid ? { widgetHeight: 7 } : { columnWidth: DEFAULT_COLUMN_SPAN }),
  };
}
