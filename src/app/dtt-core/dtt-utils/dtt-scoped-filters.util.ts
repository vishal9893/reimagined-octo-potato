import {
  DTT_FILTER_DEFINITIONS,
  DttDataRow,
  DttFilterState,
} from '../dtt-registries/dtt-filter.registry';
import { generateId } from './dtt-id-generator.util';

export type DttFilterScopeLevel = 'dashboard' | 'section' | 'widget';

export interface DttDrillStep {
  dimension: string;
  value: string;
}

export interface ScopedFilterChip<TData = Record<string, unknown>> {
  id: string;
  key: string;
  value: string;
  label: string;
  fieldType?: 'string' | 'number';
  datasetId?: string;
  data?: TData;
}

export function resolveNextDrillDimension(
  columns: readonly { name: string; type: 'string' | 'number' }[],
  baseDimension: string,
  steps: readonly DttDrillStep[]
): string | null {
  const stringCols = columns
    .filter((c) => c.type === 'string' && c.name !== 'id')
    .map((c) => c.name);
  if (!stringCols.length) return null;
  const preferredOrder = ['region', 'category', 'channel', 'priority', 'month'];
  const ordered = [
    ...preferredOrder.filter((d) => stringCols.includes(d)),
    ...stringCols.filter((d) => !preferredOrder.includes(d)),
  ];
  const used = new Set(steps.map((s) => s.dimension));
  if (!used.has(baseDimension) && stringCols.includes(baseDimension)) {
    return baseDimension;
  }
  return ordered.find((d) => !used.has(d)) ?? null;
}

export function countActiveFilters(
  filters: DttFilterState,
  crossFilter: { dimension: string; value: string } | null,
  extraChipsCount = 0
): number {
  let count = extraChipsCount + (crossFilter ? 1 : 0);
  for (const def of DTT_FILTER_DEFINITIONS) {
    if (def.isActive(filters[def.key])) count++;
  }
  return count;
}

export function matchesGlobalAndCross(
  row: DttDataRow,
  filters: DttFilterState,
  metricKey: string,
  crossFilter: { dimension: string; value: string } | null
): boolean {
  for (const def of DTT_FILTER_DEFINITIONS) {
    if (!def.matchRow(row, filters[def.key], metricKey)) return false;
  }
  if (crossFilter && crossFilter.dimension in row && String(row[crossFilter.dimension]) !== crossFilter.value) {
    return false;
  }
  return true;
}

function matchByOperator(
  rawCell: string | number,
  rawFilter: string,
  operator?: unknown
): boolean {
  const op = typeof operator === 'string' ? operator.toLowerCase() : '';
  const cellNum = typeof rawCell === 'number' ? rawCell : Number(rawCell);
  const filterNum = Number(rawFilter.replace(/^[><=!\s]+/, ''));

  if (op === 'gt') return !Number.isNaN(cellNum) && !Number.isNaN(filterNum) && cellNum > filterNum;
  if (op === 'gte') return !Number.isNaN(cellNum) && !Number.isNaN(filterNum) && cellNum >= filterNum;
  if (op === 'lt') return !Number.isNaN(cellNum) && !Number.isNaN(filterNum) && cellNum < filterNum;
  if (op === 'lte') return !Number.isNaN(cellNum) && !Number.isNaN(filterNum) && cellNum <= filterNum;
  if (op === 'neq') return String(rawCell).toLowerCase() !== rawFilter.toLowerCase();
  if (op === 'contains') return String(rawCell).toLowerCase().includes(rawFilter.toLowerCase());
  if (op === 'in') {
    const items = rawFilter.split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
    return !items.length || items.includes(String(rawCell).toLowerCase());
  }
  return false;
}

function matchNumericExpression(cellValue: number, expr: string): boolean {
  const match = expr.match(/^(>=|<=|>|<|=|!=)\s*(-?\d+(?:\.\d+)?)$/);
  if (match) {
    const [, op, numStr] = match;
    const target = Number(numStr);
    if (op === '>=') return cellValue >= target;
    if (op === '<=') return cellValue <= target;
    if (op === '>') return cellValue > target;
    if (op === '<') return cellValue < target;
    if (op === '!=') return cellValue !== target;
    return cellValue === target;
  }
  const num = Number(expr);
  return Number.isNaN(num) ? true : cellValue >= num;
}

export function matchesFilterChips(
  row: DttDataRow,
  chips: ScopedFilterChip[],
  metricKey: string
): boolean {
  return chips.every((chip) => {
    const rawVal = chip.value.trim();
    if (!rawVal || rawVal.toLowerCase() === 'all') return true;

    const def = DTT_FILTER_DEFINITIONS.find((d) => d.key === chip.key);
    if (def?.matchChip) return def.matchChip(row, rawVal, metricKey);

    if (!(chip.key in row)) {
      return def ? def.matchRow(row, rawVal, metricKey) : true;
    }

    const cell = row[chip.key];
    const customOp = chip.data && typeof chip.data === 'object' ? chip.data['operator'] : undefined;
    if (typeof customOp === 'string' && customOp.trim()) {
      return matchByOperator(cell, rawVal, customOp);
    }

    if (typeof cell === 'number' || chip.fieldType === 'number') {
      return matchNumericExpression(Number(cell), rawVal);
    }

    if (rawVal.includes(',')) {
      const allowed = rawVal.split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
      return !allowed.length || allowed.includes(String(cell).toLowerCase());
    }

    return String(cell).toLowerCase() === rawVal.toLowerCase();
  });
}

export function filterDatasetRows(
  rows: DttDataRow[],
  filters: DttFilterState,
  metricKey: string,
  crossFilter: { dimension: string; value: string } | null,
  chips: ScopedFilterChip[],
  drillSteps: DttDrillStep[] = []
): DttDataRow[] {
  return rows.filter(
    (r) =>
      matchesGlobalAndCross(r, filters, metricKey, crossFilter) &&
      (!chips.length || matchesFilterChips(r, chips, metricKey)) &&
      (!drillSteps.length ||
        drillSteps.every((step) => !(step.dimension in r) || String(r[step.dimension]) === step.value))
  );
}

export interface DatasetMetricMeta {
  columns: { name: string; type: 'string' | 'number' }[];
  primaryMetric?: string;
}

export function resolveDatasetMetricKey(dataset: DatasetMetricMeta, metricOverride?: string): string {
  const raw = metricOverride === 'growth' ? 'growthPct' : metricOverride;
  if (raw && dataset.columns.some((c) => c.name === raw)) return raw;
  return dataset.primaryMetric ?? dataset.columns.find((c) => c.type === 'number')?.name ?? 'revenue';
}

export interface ScopedChipOptions<TData = Record<string, unknown>> {
  fieldType?: 'string' | 'number';
  datasetId?: string;
  data?: TData;
}

export function upsertScopedChipInList(
  list: ScopedFilterChip[],
  level: DttFilterScopeLevel,
  key: string,
  value: string,
  options?: ScopedChipOptions
): ScopedFilterChip[] {
  const chip: ScopedFilterChip = {
    id: generateId(`${level}-${key}-${value || 'all'}`, 4),
    key,
    value,
    label: `${key}: ${value || 'all'}`,
    ...(options?.fieldType ? { fieldType: options.fieldType } : {}),
    ...(options?.datasetId ? { datasetId: options.datasetId } : {}),
    ...(options?.data ? { data: options.data } : {}),
  };
  return [...list.filter((c) => c.key !== key), chip];
}

export function patchScopedChipInList(
  list: ScopedFilterChip[],
  chipId: string,
  nextValue: string
): ScopedFilterChip[] {
  return list.map((c) =>
    c.id === chipId ? { ...c, value: nextValue, label: `${c.key}: ${nextValue}` } : c
  );
}

export function removeScopedChipFromList(
  list: ScopedFilterChip[],
  chipId: string
): ScopedFilterChip[] {
  return list.filter((c) => c.id !== chipId);
}
