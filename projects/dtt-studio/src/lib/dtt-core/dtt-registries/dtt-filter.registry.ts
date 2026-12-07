export type DttDataRow = Record<string, string | number>;

export interface DttFilterState {
  dateRange: '7d' | '30d' | '90d' | 'all';
  region: string;
  category: string;
  month: string;
  channel: string;
  priority: string;
  minValue: number;
  search: string;
}

export interface DttFilterOption {
  value: string | number;
  label: string;
}

export interface DttFilterDefinition {
  key: keyof DttFilterState;
  label: string;
  shortLabel: string;
  controlType: 'select' | 'number-select' | 'text';
  defaultValue: string | number;
  placeholder?: string;
  options?: DttFilterOption[];
  isActive: (value: string | number) => boolean;
  matchRow: (row: DttDataRow, value: string | number, metricKey: string) => boolean;
  matchChip?: (row: DttDataRow, chipValue: string, metricKey: string) => boolean;
}

export function toMaxDays(range: string): number {
  return range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : Infinity;
}

function matchSelectColumn(row: DttDataRow, col: string, value: string | number): boolean {
  const str = String(value);
  if (str === 'all' || !(col in row)) return true;
  return String(row[col]) === str;
}

const REGION_OPTIONS: DttFilterOption[] = [
  { value: 'all', label: 'All Regions' },
  { value: 'North', label: 'North' },
  { value: 'South', label: 'South' },
  { value: 'East', label: 'East' },
  { value: 'West', label: 'West' },
];

const CATEGORY_OPTIONS: DttFilterOption[] = [
  { value: 'all', label: 'All Categories' },
  { value: 'SaaS', label: 'SaaS' },
  { value: 'Cloud', label: 'Cloud' },
  { value: 'Services', label: 'Services' },
  { value: 'Hardware', label: 'Hardware' },
];

const MONTH_OPTIONS: DttFilterOption[] = [
  { value: 'all', label: 'All Months' },
  ...['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'].map((m) => ({
    value: m,
    label: m,
  })),
];

const CHANNEL_OPTIONS: DttFilterOption[] = [
  { value: 'all', label: 'All Channels' },
  ...['Enterprise', 'Self-Serve', 'Partner', 'Paid Search', 'Organic', 'Social', 'Email', 'Events'].map(
    (c) => ({ value: c, label: c })
  ),
];

const PRIORITY_OPTIONS: DttFilterOption[] = [
  { value: 'all', label: 'All Priorities' },
  ...['Critical', 'High', 'Medium', 'Low'].map((p) => ({ value: p, label: p })),
];

/**
 * Single source of truth for all dashboard filters.
 * Adding a new filter entry here automatically registers it across:
 * Studio Filter Panel, Publish Filter Bar, Active Pills, Scoped Filter Dropdowns, and Filtering Engine.
 */
export const DTT_FILTER_DEFINITIONS: DttFilterDefinition[] = [
  {
    key: 'dateRange',
    label: 'Time Range',
    shortLabel: 'range',
    controlType: 'select',
    defaultValue: 'all',
    options: [
      { value: 'all', label: 'All Time' },
      { value: '90d', label: 'Last 90 Days' },
      { value: '30d', label: 'Last 30 Days' },
      { value: '7d', label: 'Last 7 Days' },
    ],
    isActive: (v) => v !== 'all',
    matchRow: (r, v) => (typeof r['daysAgo'] === 'number' ? r['daysAgo'] <= toMaxDays(String(v)) : true),
    matchChip: (r, cv) => (typeof r['daysAgo'] === 'number' ? r['daysAgo'] <= toMaxDays(cv) : true),
  },
  {
    key: 'month',
    label: 'Month',
    shortLabel: 'month',
    controlType: 'select',
    defaultValue: 'all',
    options: MONTH_OPTIONS,
    isActive: (v) => v !== 'all',
    matchRow: (r, v) => matchSelectColumn(r, 'month', v),
  },
  {
    key: 'region',
    label: 'Region',
    shortLabel: 'region',
    controlType: 'select',
    defaultValue: 'all',
    options: REGION_OPTIONS,
    isActive: (v) => v !== 'all',
    matchRow: (r, v) => matchSelectColumn(r, 'region', v),
  },
  {
    key: 'category',
    label: 'Category',
    shortLabel: 'category',
    controlType: 'select',
    defaultValue: 'all',
    options: CATEGORY_OPTIONS,
    isActive: (v) => v !== 'all',
    matchRow: (r, v) => matchSelectColumn(r, 'category', v),
  },
  {
    key: 'channel',
    label: 'Channel',
    shortLabel: 'channel',
    controlType: 'select',
    defaultValue: 'all',
    options: CHANNEL_OPTIONS,
    isActive: (v) => v !== 'all',
    matchRow: (r, v) => matchSelectColumn(r, 'channel', v),
  },
  {
    key: 'priority',
    label: 'Priority (Support)',
    shortLabel: 'priority',
    controlType: 'select',
    defaultValue: 'all',
    options: PRIORITY_OPTIONS,
    isActive: (v) => v !== 'all',
    matchRow: (r, v) => matchSelectColumn(r, 'priority', v),
  },
  {
    key: 'minValue',
    label: 'Min Primary Metric',
    shortLabel: 'min',
    controlType: 'number-select',
    defaultValue: 0,
    options: [
      { value: 0, label: 'Any Value' },
      { value: 100, label: '≥ 100' },
      { value: 500, label: '≥ 500' },
      { value: 30000, label: '≥ 30,000' },
      { value: 50000, label: '≥ 50,000' },
    ],
    isActive: (v) => Number(v) > 0,
    matchRow: (r, v, metricKey) =>
      Number(v) <= 0 || typeof r[metricKey] !== 'number' || Number(r[metricKey]) >= Number(v),
    matchChip: (r, cv, metricKey) => {
      const min = Number(cv);
      return Number.isNaN(min) || typeof r[metricKey] !== 'number' || Number(r[metricKey]) >= min;
    },
  },
  {
    key: 'search',
    label: 'Search',
    shortLabel: 'search',
    controlType: 'text',
    defaultValue: '',
    placeholder: 'Month, region, channel...',
    isActive: (v) => String(v).trim().length > 0,
    matchRow: (r, v) => {
      const q = String(v).trim().toLowerCase();
      return !q || Object.values(r).some((val) => String(val).toLowerCase().includes(q));
    },
    matchChip: (r, cv) => {
      const q = cv.toLowerCase();
      return Object.values(r).some((val) => String(val).toLowerCase().includes(q));
    },
  },
];

export function createDefaultFilters(): DttFilterState {
  const defaults = {} as Record<keyof DttFilterState, unknown>;
  for (const def of DTT_FILTER_DEFINITIONS) {
    defaults[def.key] = def.defaultValue;
  }
  return defaults as unknown as DttFilterState;
}
