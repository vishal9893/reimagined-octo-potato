import { LayoutNodeJson, SalesRecord } from './bi.model';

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
        value: 'My Dashboard',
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
                layoutProps: { columnWidth: 6, variant: 'bar-chart', dimension: 'region', metric: 'revenue', label: 'Revenue by Region' },
              },
              {
                type: 'grid',
                id: 'grid-1',
                name: 'grid',
                layoutProps: { widgetHeight: 6, variant: 'data-table', label: 'Sales Grid' },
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
        value: 'My Dashboard 2',
      },
      {
        type: 'row',
        id: 'row-2',
        name: 'row',
        widgets: [
          {
            type: 'column',
            id: 'column-2',
            name: 'column',
            layoutProps: { columnWidth: 6 },
            widgets: [
              {
                type: 'chart',
                id: 'chart-2',
                name: 'chart',
                layoutProps: { columnWidth: 6, variant: 'line-chart', metric: 'revenue', label: 'Monthly Trend' },
              },
              {
                type: 'grid',
                id: 'grid-2',
                name: 'grid',
                layoutProps: { widgetHeight: 6, variant: 'data-table', label: 'Sales Grid 2' },
              },
            ],
          },
        ],
      },
    ],
  },
];
