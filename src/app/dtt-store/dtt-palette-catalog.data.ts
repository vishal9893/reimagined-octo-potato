import { DttFilterPreset, DttPaletteBlock, DttWidgetVariant } from './dtt.model';

export const DEFAULT_SECTION_TEMPLATES: DttPaletteBlock[] = [
  {
    id: 'sec-exec',
    type: 'section',
    label: 'Executive KPI + Grid',
    desc: '3 KPIs + Bar & Pivot Grid',
    layoutProps: { label: 'Executive Summary' },
    template: {
      type: 'section',
      id: 'sec-exec',
      name: 'section',
      widgets: [
        { type: 'header', id: 'hdr', name: 'header', value: 'Executive Summary' },
        {
          type: 'row',
          id: 'r1',
          name: 'row',
          widgets: [
            {
              type: 'column',
              id: 'c1',
              name: 'column',
              layoutProps: { columnWidth: 4 },
              widgets: [{ type: 'chart', id: 'w1', name: 'chart', layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'revenue', label: 'Total Revenue' } }],
            },
            {
              type: 'column',
              id: 'c2',
              name: 'column',
              layoutProps: { columnWidth: 4 },
              widgets: [{ type: 'chart', id: 'w2', name: 'chart', layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'orders', label: 'Total Orders' } }],
            },
            {
              type: 'column',
              id: 'c3',
              name: 'column',
              layoutProps: { columnWidth: 4 },
              widgets: [{ type: 'chart', id: 'w3', name: 'chart', layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'growth', label: 'Avg Growth %' } }],
            },
          ],
        },
        {
          type: 'row',
          id: 'r2',
          name: 'row',
          widgets: [
            {
              type: 'column',
              id: 'c4',
              name: 'column',
              layoutProps: { columnWidth: 6 },
              widgets: [{ type: 'chart', id: 'w4', name: 'chart', layoutProps: { datasetId: 'ds-sales', variant: 'area-chart', dimension: 'month', metric: 'revenue', label: 'Revenue Area Trend' } }],
            },
            {
              type: 'column',
              id: 'c5',
              name: 'column',
              layoutProps: { columnWidth: 6 },
              widgets: [{ type: 'grid', id: 'w5', name: 'grid', layoutProps: { datasetId: 'ds-sales', widgetHeight: 7, variant: 'pivot-grid', dimension: 'region', columnDimension: 'category', metric: 'revenue', label: 'Sales Pivot Grid' } }],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'sec-marketing',
    type: 'section',
    label: 'Marketing Funnel & Spend',
    desc: 'Funnel + Scatter + Campaigns Grid',
    layoutProps: { label: 'Marketing Funnel' },
    template: {
      type: 'section',
      id: 'sec-marketing',
      name: 'section',
      widgets: [
        { type: 'header', id: 'hdr', name: 'header', value: 'Marketing Funnel' },
        {
          type: 'row',
          id: 'r1',
          name: 'row',
          widgets: [
            {
              type: 'column',
              id: 'c1',
              name: 'column',
              layoutProps: { columnWidth: 6 },
              widgets: [{ type: 'chart', id: 'w1', name: 'chart', layoutProps: { datasetId: 'ds-marketing', variant: 'funnel-chart', dimension: 'channel', metric: 'leads', label: 'Lead Funnel by Channel' } }],
            },
            {
              type: 'column',
              id: 'c2',
              name: 'column',
              layoutProps: { columnWidth: 6 },
              widgets: [{ type: 'chart', id: 'w2', name: 'chart', layoutProps: { datasetId: 'ds-marketing', variant: 'scatter-chart', dimension: 'channel', metric: 'leads', secondaryMetric: 'spend', label: 'Spend vs Leads' } }],
            },
          ],
        },
        {
          type: 'row',
          id: 'r2',
          name: 'row',
          widgets: [
            {
              type: 'column',
              id: 'c3',
              name: 'column',
              layoutProps: { columnWidth: 12 },
              widgets: [{ type: 'grid', id: 'w3', name: 'grid', layoutProps: { datasetId: 'ds-marketing', widgetHeight: 7, variant: 'data-table', label: 'Marketing Campaigns Grid' } }],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'sec-support',
    type: 'section',
    label: 'Support & SLA Operations',
    desc: 'Heatmap + Stacked Bar + SLA Grid',
    layoutProps: { label: 'Support & SLA' },
    template: {
      type: 'section',
      id: 'sec-support',
      name: 'section',
      widgets: [
        { type: 'header', id: 'hdr', name: 'header', value: 'Support & SLA' },
        {
          type: 'row',
          id: 'r1',
          name: 'row',
          widgets: [
            {
              type: 'column',
              id: 'c1',
              name: 'column',
              layoutProps: { columnWidth: 6 },
              widgets: [{ type: 'chart', id: 'w1', name: 'chart', layoutProps: { datasetId: 'ds-support', variant: 'stacked-bar', dimension: 'priority', metric: 'tickets', secondaryMetric: 'resolved', label: 'Tickets vs Resolved' } }],
            },
            {
              type: 'column',
              id: 'c2',
              name: 'column',
              layoutProps: { columnWidth: 6 },
              widgets: [{ type: 'chart', id: 'w2', name: 'chart', layoutProps: { datasetId: 'ds-support', variant: 'heatmap', dimension: 'region', columnDimension: 'category', metric: 'tickets', label: 'Tickets Heatmap' } }],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'sec-blank',
    type: 'section',
    label: 'Blank 2-Column Tab',
    desc: 'Empty 6/12 + 6/12 columns',
    layoutProps: { label: 'New Section' },
    template: {
      type: 'section',
      id: 'sec-blank',
      name: 'section',
      widgets: [
        { type: 'header', id: 'hdr', name: 'header', value: 'New Section' },
        {
          type: 'row',
          id: 'r1',
          name: 'row',
          widgets: [
            { type: 'column', id: 'c1', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [] },
            { type: 'column', id: 'c2', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [] },
          ],
        },
      ],
    },
  },
];

export const DEFAULT_CHART_ITEMS: DttPaletteBlock[] = [
  { id: 'kpi', type: 'chart', icon: '123', label: 'Big Number KPI', desc: 'Single metric summary (Sales)', layoutProps: { columnWidth: 6, datasetId: 'ds-sales', label: 'Total Revenue', variant: 'kpi' as DttWidgetVariant, metric: 'revenue' } },
  { id: 'bar', type: 'chart', icon: '\u25AC', label: 'Bar Chart', desc: 'Compare by dimension (Sales)', layoutProps: { columnWidth: 6, datasetId: 'ds-sales', label: 'Revenue by Region', variant: 'bar-chart' as DttWidgetVariant, dimension: 'region', metric: 'revenue' } },
  { id: 'stacked', type: 'chart', icon: '\u258A', label: 'Grouped Column Chart', desc: 'Compare 2 metrics (Support)', layoutProps: { columnWidth: 6, datasetId: 'ds-support', label: 'Tickets vs Resolved', variant: 'stacked-bar' as DttWidgetVariant, dimension: 'priority', metric: 'tickets', secondaryMetric: 'resolved' } },
  { id: 'line', type: 'chart', icon: '\u2571', label: 'Time-Series Line', desc: 'Monthly trend line (Sales)', layoutProps: { columnWidth: 6, datasetId: 'ds-sales', label: 'Revenue Trend', variant: 'line-chart' as DttWidgetVariant, dimension: 'month', metric: 'revenue' } },
  { id: 'area', type: 'chart', icon: '\u25E2', label: 'Area Trend Chart', desc: 'Filled trend curve (Sales)', layoutProps: { columnWidth: 6, datasetId: 'ds-sales', label: 'Monthly Revenue Area', variant: 'area-chart' as DttWidgetVariant, dimension: 'month', metric: 'revenue' } },
  { id: 'donut', type: 'chart', icon: '\u25D4', label: 'Donut Ring Chart', desc: 'Share breakdown (Marketing)', layoutProps: { columnWidth: 6, datasetId: 'ds-marketing', label: 'Spend by Channel', variant: 'donut-chart' as DttWidgetVariant, dimension: 'channel', metric: 'spend' } },
  { id: 'scatter', type: 'chart', icon: '\u2059', label: 'Scatter / XY Plot', desc: 'Correlation plot (Marketing)', layoutProps: { columnWidth: 6, datasetId: 'ds-marketing', label: 'Spend vs Leads', variant: 'scatter-chart' as DttWidgetVariant, dimension: 'channel', metric: 'leads', secondaryMetric: 'spend' } },
  { id: 'funnel', type: 'chart', icon: '\u25BC', label: 'Conversion Funnel', desc: 'Ranked funnel (Marketing)', layoutProps: { columnWidth: 6, datasetId: 'ds-marketing', label: 'Leads Funnel', variant: 'funnel-chart' as DttWidgetVariant, dimension: 'channel', metric: 'leads' } },
  { id: 'heatmap', type: 'chart', icon: '\u25A6', label: 'Matrix Heatmap', desc: '2D intensity grid (Support)', layoutProps: { columnWidth: 6, datasetId: 'ds-support', label: 'Support Heatmap', variant: 'heatmap' as DttWidgetVariant, dimension: 'region', columnDimension: 'category', metric: 'tickets' } },
  { id: 'grid-sales', type: 'grid', icon: '\u229E', label: 'Sales Data Grid', desc: 'Sortable/filterable table (Sales)', layoutProps: { widgetHeight: 7, datasetId: 'ds-sales', label: 'Sales Grid', variant: 'data-table' as DttWidgetVariant } },
  { id: 'grid-mkt', type: 'grid', icon: '\u229E', label: 'Marketing Campaigns Grid', desc: 'Campaign spend & ROI (Marketing)', layoutProps: { widgetHeight: 7, datasetId: 'ds-marketing', label: 'Campaigns Grid', variant: 'data-table' as DttWidgetVariant } },
  { id: 'pivot-grid', type: 'grid', icon: '\u25EB', label: 'Pivot Matrix Grid', desc: 'Cross-tab totals (Sales)', layoutProps: { widgetHeight: 7, datasetId: 'ds-sales', label: 'Region \u00D7 Category Pivot', variant: 'pivot-grid' as DttWidgetVariant, dimension: 'region', columnDimension: 'category', metric: 'revenue' } },
  { id: 'kpi-grid', type: 'grid', icon: '\u25A4', label: 'SLA Scorecard Grid', desc: 'Progress & CSAT grid (Support)', layoutProps: { widgetHeight: 7, datasetId: 'ds-support', label: 'SLA Scorecard Grid', variant: 'kpi-grid' as DttWidgetVariant, dimension: 'priority', metric: 'tickets', secondaryMetric: 'csatPct' } },
];

export const DEFAULT_FILTER_PRESETS: DttFilterPreset[] = [
  { id: 'f-30d', label: 'dateRange: 30d', key: 'dateRange', value: '30d' },
  { id: 'f-north', label: 'region: North', key: 'region', value: 'North' },
  { id: 'f-saas', label: 'category: SaaS', key: 'category', value: 'SaaS' },
  { id: 'f-paid', label: 'channel: Paid Search', key: 'channel', value: 'Paid Search' },
  { id: 'f-high', label: 'priority: High', key: 'priority', value: 'High' },
  { id: 'f-aug', label: 'month: Aug', key: 'month', value: 'Aug' },
  { id: 'f-min', label: 'minValue: 40000', key: 'minValue', value: '40000' },
];
