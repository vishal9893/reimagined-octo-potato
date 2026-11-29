import { BiDashboard, SalesRecord } from './bi.model';

export const SAMPLE_SALES_DATA: SalesRecord[] = [
  { id: 'S-101', month: 'Jan', daysAgo: 85, region: 'North', category: 'SaaS', revenue: 42000, orders: 120, growthPct: 12 },
  { id: 'S-102', month: 'Feb', daysAgo: 70, region: 'South', category: 'Cloud', revenue: 38500, orders: 95, growthPct: 9 },
  { id: 'S-103', month: 'Mar', daysAgo: 55, region: 'East', category: 'Services', revenue: 29400, orders: 64, growthPct: 6 },
  { id: 'S-104', month: 'Apr', daysAgo: 40, region: 'West', category: 'Hardware', revenue: 51200, orders: 140, growthPct: 15 },
  { id: 'S-105', month: 'May', daysAgo: 28, region: 'North', category: 'Cloud', revenue: 61800, orders: 162, growthPct: 18 },
  { id: 'S-106', month: 'Jun', daysAgo: 21, region: 'South', category: 'SaaS', revenue: 54900, orders: 150, growthPct: 14 },
  { id: 'S-107', month: 'Jul', daysAgo: 14, region: 'East', category: 'Cloud', revenue: 47300, orders: 118, growthPct: 11 },
  { id: 'S-108', month: 'Aug', daysAgo: 6, region: 'West', category: 'SaaS', revenue: 68400, orders: 185, growthPct: 22 },
  { id: 'S-109', month: 'Sep', daysAgo: 3, region: 'North', category: 'Services', revenue: 35600, orders: 82, growthPct: 8 },
  { id: 'S-110', month: 'Oct', daysAgo: 1, region: 'South', category: 'Hardware', revenue: 44800, orders: 112, growthPct: 10 },
];

export const DEFAULT_DASHBOARDS: BiDashboard[] = [
  {
    id: 'exec-overview',
    name: 'Sales & Revenue Overview',
    published: true,
    filters: { dateRange: 'all', region: 'all', category: 'all', search: '' },
    layout: [
      {
        type: 'row',
        props: { label: 'KPI Row' },
        widgets: [
          {
            type: 'column',
            props: { label: 'Col 1', colSpan: 4 },
            widgets: [
              { type: 'widget', props: { label: 'Total Revenue', variant: 'kpi', metric: 'revenue' } },
            ],
          },
          {
            type: 'column',
            props: { label: 'Col 2', colSpan: 4 },
            widgets: [
              { type: 'widget', props: { label: 'Total Orders', variant: 'kpi', metric: 'orders' } },
            ],
          },
          {
            type: 'column',
            props: { label: 'Col 3', colSpan: 4 },
            widgets: [
              { type: 'widget', props: { label: 'Avg Growth %', variant: 'kpi', metric: 'growth' } },
            ],
          },
        ],
      },
      {
        type: 'row',
        props: { label: 'Charts Row' },
        widgets: [
          {
            type: 'column',
            props: { label: 'Regional Revenue', colSpan: 7 },
            widgets: [
              { type: 'widget', props: { label: 'Revenue by Region', variant: 'bar-chart', dimension: 'region', metric: 'revenue' } },
            ],
          },
          {
            type: 'column',
            props: { label: 'Category Mix', colSpan: 5 },
            widgets: [
              { type: 'widget', props: { label: 'Category Share', variant: 'donut-chart', dimension: 'category' } },
            ],
          },
        ],
      },
      {
        type: 'row',
        props: { label: 'Trend & Table Row' },
        widgets: [
          {
            type: 'column',
            props: { label: 'Trend', colSpan: 6 },
            widgets: [
              { type: 'widget', props: { label: 'Monthly Revenue Trend', variant: 'line-chart', metric: 'revenue' } },
            ],
          },
          {
            type: 'column',
            props: { label: 'Records', colSpan: 6 },
            widgets: [
              { type: 'widget', props: { label: 'Sales Transactions', variant: 'data-table' } },
            ],
          },
        ],
      },
    ],
  },
];
