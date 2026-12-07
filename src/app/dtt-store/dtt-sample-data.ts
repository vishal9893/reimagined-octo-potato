import { generateId } from '../dtt-core/dtt-utils/dtt-id-generator.util';
import { DEFAULT_COLUMN_SPAN, DttDataRow, DttDataset, LayoutNodeJson } from './dtt.model';

export function createBlankSectionLayout(title: string): LayoutNodeJson {
  return {
    type: 'section',
    id: generateId('section'),
    name: 'section',
    widgets: [
      {
        type: 'header',
        id: generateId('header'),
        name: 'header',
        value: title,
      },
      {
        type: 'row',
        id: generateId('row'),
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: generateId('column'),
            name: 'column',
            layoutProps: { columnWidth: DEFAULT_COLUMN_SPAN },
            widgets: [],
          },
          {
            type: 'column',
            id: generateId('column'),
            name: 'column',
            layoutProps: { columnWidth: DEFAULT_COLUMN_SPAN },
            widgets: [],
          },
        ],
      },
    ],
  };
}

const SAMPLE_SALES_DATA: DttDataRow[] = [
  { id: 'S-101', month: 'Jan', daysAgo: 85, region: 'North', category: 'SaaS', channel: 'Enterprise', revenue: 42000, orders: 120, growthPct: 12 },
  { id: 'S-102', month: 'Feb', daysAgo: 70, region: 'South', category: 'Cloud', channel: 'Self-Serve', revenue: 38500, orders: 95, growthPct: 9 },
  { id: 'S-103', month: 'Mar', daysAgo: 55, region: 'East', category: 'Services', channel: 'Partner', revenue: 29400, orders: 64, growthPct: 6 },
  { id: 'S-104', month: 'Apr', daysAgo: 40, region: 'West', category: 'Hardware', channel: 'Enterprise', revenue: 51200, orders: 140, growthPct: 15 },
  { id: 'S-105', month: 'May', daysAgo: 28, region: 'North', category: 'Cloud', channel: 'Enterprise', revenue: 61800, orders: 162, growthPct: 18 },
  { id: 'S-106', month: 'Jun', daysAgo: 21, region: 'South', category: 'SaaS', channel: 'Self-Serve', revenue: 54900, orders: 150, growthPct: 14 },
  { id: 'S-107', month: 'Jul', daysAgo: 14, region: 'East', category: 'Cloud', channel: 'Partner', revenue: 47300, orders: 118, growthPct: 11 },
  { id: 'S-108', month: 'Aug', daysAgo: 6, region: 'West', category: 'SaaS', channel: 'Enterprise', revenue: 68400, orders: 185, growthPct: 22 },
  { id: 'S-109', month: 'Sep', daysAgo: 3, region: 'North', category: 'Services', channel: 'Partner', revenue: 35600, orders: 82, growthPct: 8 },
  { id: 'S-110', month: 'Oct', daysAgo: 1, region: 'South', category: 'Hardware', channel: 'Self-Serve', revenue: 44800, orders: 112, growthPct: 10 },
];

export const SAMPLE_MARKETING_DATA: DttDataRow[] = [
  { id: 'M-201', month: 'Jan', daysAgo: 82, region: 'North', category: 'SaaS', channel: 'Paid Search', spend: 14200, leads: 640, conversions: 118, roiPct: 185 },
  { id: 'M-202', month: 'Feb', daysAgo: 68, region: 'South', category: 'Cloud', channel: 'Organic', spend: 6800, leads: 520, conversions: 94, roiPct: 240 },
  { id: 'M-203', month: 'Mar', daysAgo: 52, region: 'East', category: 'SaaS', channel: 'Social', spend: 11400, leads: 480, conversions: 72, roiPct: 142 },
  { id: 'M-204', month: 'Apr', daysAgo: 38, region: 'West', category: 'Hardware', channel: 'Events', spend: 19500, leads: 410, conversions: 86, roiPct: 164 },
  { id: 'M-205', month: 'May', daysAgo: 26, region: 'North', category: 'Cloud', channel: 'Email', spend: 4500, leads: 390, conversions: 88, roiPct: 295 },
  { id: 'M-206', month: 'Jun', daysAgo: 19, region: 'South', category: 'SaaS', channel: 'Paid Search', spend: 16800, leads: 760, conversions: 142, roiPct: 210 },
  { id: 'M-207', month: 'Jul', daysAgo: 12, region: 'East', category: 'Services', channel: 'Organic', spend: 7200, leads: 580, conversions: 104, roiPct: 255 },
  { id: 'M-208', month: 'Aug', daysAgo: 5, region: 'West', category: 'SaaS', channel: 'Paid Search', spend: 18900, leads: 890, conversions: 175, roiPct: 230 },
  { id: 'M-209', month: 'Sep', daysAgo: 3, region: 'North', category: 'Cloud', channel: 'Social', spend: 9800, leads: 430, conversions: 69, roiPct: 158 },
  { id: 'M-210', month: 'Oct', daysAgo: 1, region: 'East', category: 'Services', channel: 'Email', spend: 5100, leads: 460, conversions: 102, roiPct: 310 },
];

export const SAMPLE_SUPPORT_DATA: DttDataRow[] = [
  { id: 'T-301', month: 'Jan', daysAgo: 80, region: 'North', category: 'Cloud', priority: 'High', tickets: 145, resolved: 138, avgHours: 4.2, csatPct: 92 },
  { id: 'T-302', month: 'Feb', daysAgo: 65, region: 'South', category: 'SaaS', priority: 'Critical', tickets: 62, resolved: 60, avgHours: 1.8, csatPct: 95 },
  { id: 'T-303', month: 'Mar', daysAgo: 50, region: 'East', category: 'Services', priority: 'Medium', tickets: 190, resolved: 174, avgHours: 6.5, csatPct: 88 },
  { id: 'T-304', month: 'Apr', daysAgo: 35, region: 'West', category: 'Hardware', priority: 'Low', tickets: 112, resolved: 108, avgHours: 9.1, csatPct: 90 },
  { id: 'T-305', month: 'May', daysAgo: 25, region: 'North', category: 'SaaS', priority: 'Critical', tickets: 54, resolved: 53, avgHours: 1.4, csatPct: 97 },
  { id: 'T-306', month: 'Jun', daysAgo: 18, region: 'South', category: 'Cloud', priority: 'High', tickets: 168, resolved: 159, avgHours: 3.9, csatPct: 93 },
  { id: 'T-307', month: 'Jul', daysAgo: 11, region: 'East', category: 'SaaS', priority: 'Medium', tickets: 210, resolved: 198, avgHours: 5.4, csatPct: 91 },
  { id: 'T-308', month: 'Aug', daysAgo: 6, region: 'West', category: 'Cloud', priority: 'High', tickets: 176, resolved: 170, avgHours: 3.5, csatPct: 94 },
  { id: 'T-309', month: 'Sep', daysAgo: 4, region: 'North', category: 'Services', priority: 'Low', tickets: 96, resolved: 92, avgHours: 8.2, csatPct: 89 },
  { id: 'T-310', month: 'Oct', daysAgo: 1, region: 'South', category: 'Hardware', priority: 'Medium', tickets: 134, resolved: 129, avgHours: 4.8, csatPct: 94 },
];

export const INITIAL_DATASETS: DttDataset[] = [
  {
    id: 'ds-sales',
    name: 'sales_records',
    label: 'Sales & Revenue',
    kind: 'physical',
    primaryMetric: 'revenue',
    defaultDimension: 'region',
    columns: [
      { name: 'id', type: 'string' },
      { name: 'month', type: 'string' },
      { name: 'daysAgo', type: 'number' },
      { name: 'region', type: 'string' },
      { name: 'category', type: 'string' },
      { name: 'channel', type: 'string' },
      { name: 'revenue', type: 'number' },
      { name: 'orders', type: 'number' },
      { name: 'growthPct', type: 'number' },
    ],
    rows: SAMPLE_SALES_DATA.map((r) => ({ ...r })),
  },
  {
    id: 'ds-marketing',
    name: 'marketing_campaigns',
    label: 'Marketing Campaigns',
    kind: 'physical',
    primaryMetric: 'leads',
    defaultDimension: 'channel',
    columns: [
      { name: 'id', type: 'string' },
      { name: 'month', type: 'string' },
      { name: 'daysAgo', type: 'number' },
      { name: 'region', type: 'string' },
      { name: 'category', type: 'string' },
      { name: 'channel', type: 'string' },
      { name: 'spend', type: 'number' },
      { name: 'leads', type: 'number' },
      { name: 'conversions', type: 'number' },
      { name: 'roiPct', type: 'number' },
    ],
    rows: SAMPLE_MARKETING_DATA.map((r) => ({ ...r })),
  },
  {
    id: 'ds-support',
    name: 'support_tickets',
    label: 'Support & SLA',
    kind: 'physical',
    primaryMetric: 'tickets',
    defaultDimension: 'priority',
    columns: [
      { name: 'id', type: 'string' },
      { name: 'month', type: 'string' },
      { name: 'daysAgo', type: 'number' },
      { name: 'region', type: 'string' },
      { name: 'category', type: 'string' },
      { name: 'priority', type: 'string' },
      { name: 'tickets', type: 'number' },
      { name: 'resolved', type: 'number' },
      { name: 'avgHours', type: 'number' },
      { name: 'csatPct', type: 'number' },
    ],
    rows: SAMPLE_SUPPORT_DATA.map((r) => ({ ...r })),
  },
];

export const DEFAULT_SECTIONS: LayoutNodeJson[] = [
  {
    type: 'section',
    id: 'section1',
    name: 'section',
    widgets: [
      {
        type: 'header',
        id: 'header-1',
        name: 'header',
        value: 'Sales Overview',
      },
      {
        type: 'row',
        id: 'row-1-kpis',
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: 'col-kpi-1',
            name: 'column',
            layoutProps: { columnWidth: 4 },
            widgets: [
              {
                type: 'chart',
                id: 'kpi-rev',
                name: 'chart',
                layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'revenue', label: 'Gross Revenue' },
              },
            ],
          },
          {
            type: 'column',
            id: 'col-kpi-2',
            name: 'column',
            layoutProps: { columnWidth: 4 },
            widgets: [
              {
                type: 'chart',
                id: 'kpi-ord',
                name: 'chart',
                layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'orders', label: 'Total Orders' },
              },
            ],
          },
          {
            type: 'column',
            id: 'col-kpi-3',
            name: 'column',
            layoutProps: { columnWidth: 4 },
            widgets: [
              {
                type: 'chart',
                id: 'kpi-grw',
                name: 'chart',
                layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'growth', label: 'Avg Growth %' },
              },
            ],
          },
        ],
      },
      {
        type: 'row',
        id: 'row-1',
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: 'column-1',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-1',
                name: 'chart',
                layoutProps: { datasetId: 'ds-sales', variant: 'bar-chart', dimension: 'region', metric: 'revenue', label: 'Revenue by Region' },
              },
            ],
          },
          {
            type: 'column',
            id: 'column-1b',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-area-1',
                name: 'chart',
                layoutProps: { datasetId: 'ds-sales', variant: 'area-chart', dimension: 'month', metric: 'revenue', label: 'Monthly Revenue Area Trend' },
              },
            ],
          },
        ],
      },
      {
        type: 'row',
        id: 'row-1-grids',
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: 'col-pivot-1',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'grid',
                id: 'pivot-1',
                name: 'grid',
                layoutProps: {
                  datasetId: 'ds-sales',
                  widgetHeight: 7,
                  variant: 'pivot-grid',
                  dimension: 'region',
                  columnDimension: 'category',
                  metric: 'revenue',
                  label: 'Region × Category Pivot Grid',
                },
              },
            ],
          },
          {
            type: 'column',
            id: 'col-grid-1',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'grid',
                id: 'grid-1',
                name: 'grid',
                layoutProps: { datasetId: 'ds-sales', widgetHeight: 7, variant: 'data-table', label: 'Sales Records Grid' },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    type: 'section',
    id: 'section2',
    name: 'section',
    widgets: [
      {
        type: 'header',
        id: 'header-2',
        name: 'header',
        value: 'Marketing & Funnel',
      },
      {
        type: 'row',
        id: 'row-2',
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: 'column-2a',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-funnel-2',
                name: 'chart',
                layoutProps: { datasetId: 'ds-marketing', variant: 'funnel-chart', dimension: 'channel', metric: 'leads', label: 'Lead Funnel by Channel' },
              },
            ],
          },
          {
            type: 'column',
            id: 'column-2b',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-donut-2',
                name: 'chart',
                layoutProps: { datasetId: 'ds-marketing', variant: 'donut-chart', dimension: 'channel', metric: 'spend', label: 'Ad Spend Share by Channel' },
              },
            ],
          },
        ],
      },
      {
        type: 'row',
        id: 'row-2b',
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: 'column-2c',
            name: 'column',
            layoutProps: { columnWidth: 5 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-scatter-2',
                name: 'chart',
                layoutProps: {
                  datasetId: 'ds-marketing',
                  variant: 'scatter-chart',
                  dimension: 'channel',
                  metric: 'leads',
                  secondaryMetric: 'spend',
                  label: 'Spend vs Leads Scatter',
                },
              },
            ],
          },
          {
            type: 'column',
            id: 'column-2d',
            name: 'column',
            layoutProps: { columnWidth: 7 },
            widgets: [
              {
                type: 'grid',
                id: 'grid-mkt-2',
                name: 'grid',
                layoutProps: { datasetId: 'ds-marketing', widgetHeight: 7, variant: 'data-table', label: 'Marketing Campaigns Grid' },
              },
            ],
          },
        ],
      },
    ],
  },
  {
    type: 'section',
    id: 'section3',
    name: 'section',
    widgets: [
      {
        type: 'header',
        id: 'header-3',
        name: 'header',
        value: 'Support & Operations',
      },
      {
        type: 'row',
        id: 'row-3a',
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: 'column-3a',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-stacked-3',
                name: 'chart',
                layoutProps: {
                  datasetId: 'ds-support',
                  variant: 'stacked-bar',
                  dimension: 'priority',
                  metric: 'tickets',
                  secondaryMetric: 'resolved',
                  label: 'Tickets vs Resolved by Priority',
                },
              },
            ],
          },
          {
            type: 'column',
            id: 'column-3b',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-heat-3',
                name: 'chart',
                layoutProps: {
                  datasetId: 'ds-support',
                  variant: 'heatmap',
                  dimension: 'region',
                  columnDimension: 'category',
                  metric: 'tickets',
                  label: 'Ticket Volume Heatmap (Region × Category)',
                },
              },
            ],
          },
        ],
      },
      {
        type: 'row',
        id: 'row-3b',
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: 'column-3c',
            name: 'column',
            layoutProps: { columnWidth: 5 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-line-3',
                name: 'chart',
                layoutProps: { datasetId: 'ds-support', variant: 'line-chart', dimension: 'month', metric: 'csatPct', label: 'CSAT % Monthly Trend' },
              },
            ],
          },
          {
            type: 'column',
            id: 'column-3d',
            name: 'column',
            layoutProps: { columnWidth: 7 },
            widgets: [
              {
                type: 'grid',
                id: 'grid-sla-3',
                name: 'grid',
                layoutProps: {
                  datasetId: 'ds-support',
                  widgetHeight: 7,
                  variant: 'kpi-grid',
                  dimension: 'priority',
                  metric: 'tickets',
                  secondaryMetric: 'csatPct',
                  label: 'SLA Scorecard Grid',
                },
              },
            ],
          },
        ],
      },
    ],
  },
];
