import type { DttWidgetVariant } from './dtt-widget.registry';
import type { ColorPaletteId } from '../../core/theme/dtt-palette.registry';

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
  subtitle?: string;
  decimals?: number;
  refreshIntervalSec?: number;
  targetValue?: number;
  targetDirection?: 'above' | 'below';
  [key: string]: unknown;
}

export type DttNodePropEditorType =
  | 'text'
  | 'number'
  | 'variant'
  | 'palette'
  | 'select'
  | 'dataset'
  | 'metric'
  | 'dimension';

export const AUTO_REFRESH_OPTIONS: readonly { value: number; label: string }[] = [
  { value: 0, label: 'Auto: Off' },
  { value: 15, label: '15s' },
  { value: 30, label: '30s' },
  { value: 60, label: '1m' },
  { value: 300, label: '5m' },
];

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
    label: 'Title',
    appliesTo: ['chart', 'grid', 'section'],
    editorType: 'text',
    defaultValue: 'Untitled Chart',
    showInEditHeader: true,
    placeholder: 'Title...',
  },
  {
    key: 'subtitle',
    label: 'Subtitle / Note',
    appliesTo: ['chart', 'grid'],
    editorType: 'text',
    defaultValue: undefined,
    deleteWhenEmpty: true,
    placeholder: 'Optional description...',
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
    key: 'datasetId',
    label: 'Dataset',
    appliesTo: ['chart', 'grid'],
    editorType: 'dataset',
    defaultValue: 'ds-sales',
  },
  {
    key: 'metric',
    label: 'Primary Metric',
    appliesTo: ['chart', 'grid'],
    editorType: 'metric',
    defaultValue: 'revenue',
  },
  {
    key: 'secondaryMetric',
    label: 'Secondary Metric',
    appliesTo: ['chart', 'grid'],
    editorType: 'metric',
    defaultValue: undefined,
    deleteWhenEmpty: true,
  },
  {
    key: 'dimension',
    label: 'Dimension (X / Group By)',
    appliesTo: ['chart', 'grid'],
    editorType: 'dimension',
    defaultValue: 'region',
  },
  {
    key: 'columnDimension',
    label: 'Column Dimension',
    appliesTo: ['chart', 'grid'],
    editorType: 'dimension',
    defaultValue: 'category',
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
    key: 'targetValue',
    label: 'Target / Alert Threshold',
    appliesTo: ['chart', 'grid'],
    editorType: 'number',
    defaultValue: undefined,
    deleteWhenEmpty: true,
    placeholder: 'e.g. 50000 or 90',
  },
  {
    key: 'targetDirection',
    label: 'Target Rule',
    appliesTo: ['chart', 'grid'],
    editorType: 'select',
    defaultValue: 'above',
    deleteWhenEmpty: true,
    options: [
      { value: 'above', label: 'Good when >= Target' },
      { value: 'below', label: 'Good when <= Target' },
    ],
  },
  {
    key: 'decimals',
    label: 'Decimal Places',
    appliesTo: ['chart', 'grid'],
    editorType: 'number',
    defaultValue: undefined,
    deleteWhenEmpty: true,
    min: 0,
    max: 4,
  },
  {
    key: 'refreshIntervalSec',
    label: 'Widget Auto-Refresh',
    appliesTo: ['chart', 'grid'],
    editorType: 'select',
    defaultValue: 0,
    deleteWhenEmpty: true,
    options: AUTO_REFRESH_OPTIONS,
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
    label: 'Widget Height (px)',
    appliesTo: ['chart', 'grid'],
    editorType: 'number',
    defaultValue: undefined,
    deleteWhenEmpty: true,
    min: 100,
    max: 640,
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

export function getInspectorProps(nodeType: DttNodeType): DttNodePropDefinition[] {
  return DTT_NODE_PROP_DEFINITIONS.filter((def) => def.appliesTo.includes(nodeType));
}

export function shouldDeleteNodeProp(key: string, value: unknown): boolean {
  const def = PROP_DEF_MAP.get(key);
  if (!def?.deleteWhenEmpty) return false;
  if (key === 'refreshIntervalSec' && Number(value) === 0) return true;
  return value === '' || value === null || value === undefined || Number.isNaN(value);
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
  subtitle: string | undefined;
  decimals: number | undefined;
  refreshIntervalSec: number;
  targetValue: number | undefined;
  targetDirection: 'above' | 'below';
}

export function resolveWidgetConfig(
  props?: LayoutProps | null,
  nodeType?: DttNodeType,
  fallbackPalette?: string
): ResolvedWidgetConfig {
  const defaultVariant: DttWidgetVariant = nodeType === 'grid' ? 'data-table' : 'bar-chart';
  const rawTarget = props?.targetValue;
  const parsedTarget =
    rawTarget !== undefined && rawTarget !== null && String(rawTarget) !== '' && !Number.isNaN(Number(rawTarget))
      ? Number(rawTarget)
      : undefined;
  const rawDec = props?.decimals;
  const parsedDec =
    rawDec !== undefined && rawDec !== null && String(rawDec) !== '' && !Number.isNaN(Number(rawDec))
      ? Math.min(4, Math.max(0, Math.round(Number(rawDec))))
      : undefined;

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
    subtitle: typeof props?.subtitle === 'string' && props.subtitle ? props.subtitle : undefined,
    decimals: parsedDec,
    refreshIntervalSec: Number(props?.refreshIntervalSec ?? 0) || 0,
    targetValue: parsedTarget,
    targetDirection: props?.targetDirection === 'below' ? 'below' : 'above',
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
