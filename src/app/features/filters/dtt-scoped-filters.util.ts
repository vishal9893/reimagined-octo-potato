import {
  DTT_FILTER_DEFINITIONS,
  DttDataRow,
  DttFilterState,
} from './dtt-filter.registry';
import { generateId } from '../../shared/utils/dtt-id-generator.util';

export type DttFilterScopeLevel = 'dashboard' | 'section' | 'widget';

export interface DttDrillStep {
  dimension: string;
  value: string;
}

export interface ScopedFilterChip {
  id: string;
  key: keyof DttFilterState;
  value: string;
  label: string;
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

export function matchesFilterChips(
  row: DttDataRow,
  chips: ScopedFilterChip[],
  metricKey: string
): boolean {
  return chips.every((chip) => {
    const def = DTT_FILTER_DEFINITIONS.find((d) => d.key === chip.key);
    if (def?.matchChip) return def.matchChip(row, chip.value, metricKey);
    if (chip.key in row) return String(row[chip.key]).toLowerCase() === chip.value.toLowerCase();
    return true;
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

export function upsertScopedChipInList(
  list: ScopedFilterChip[],
  level: DttFilterScopeLevel,
  key: keyof DttFilterState,
  value: string
): ScopedFilterChip[] {
  const chip: ScopedFilterChip = {
    id: generateId(`${level}-${key}-${value}`, 4),
    key,
    value,
    label: `${key}: ${value}`,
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
