import { Component, inject, signal } from '@angular/core';
import { BiDraggableDirective } from '../../dnd';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import { BiFilterState, BiWidgetVariant, DragPayload, LayoutNodeJson, LayoutProps } from '../../store/bi.model';
export type { DragPayload } from '../../store/bi.model';

interface PaletteBlock {
  id: string;
  type: 'section' | 'column' | 'chart' | 'grid';
  label: string;
  desc: string;
  layoutProps: LayoutProps;
  template?: LayoutNodeJson;
}

interface FilterPreset {
  id: string;
  label: string;
  key: keyof BiFilterState;
  value: string;
  custom?: boolean;
}

const SECTION_TEMPLATES: PaletteBlock[] = [
  {
    id: 'sec-exec',
    type: 'section',
    label: 'Executive KPI + Grid',
    desc: '3 KPIs row + Chart & Grid row',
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
            { type: 'column', id: 'c1', name: 'column', layoutProps: { columnWidth: 4 }, widgets: [{ type: 'chart', id: 'w1', name: 'chart', layoutProps: { variant: 'kpi', metric: 'revenue', label: 'Total Revenue' } }] },
            { type: 'column', id: 'c2', name: 'column', layoutProps: { columnWidth: 4 }, widgets: [{ type: 'chart', id: 'w2', name: 'chart', layoutProps: { variant: 'kpi', metric: 'orders', label: 'Total Orders' } }] },
            { type: 'column', id: 'c3', name: 'column', layoutProps: { columnWidth: 4 }, widgets: [{ type: 'chart', id: 'w3', name: 'chart', layoutProps: { variant: 'kpi', metric: 'growth', label: 'Avg Growth %' } }] },
          ],
        },
        {
          type: 'row',
          id: 'r2',
          name: 'row',
          widgets: [
            { type: 'column', id: 'c4', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [{ type: 'chart', id: 'w4', name: 'chart', layoutProps: { variant: 'bar-chart', dimension: 'region', metric: 'revenue', label: 'Revenue by Region' } }] },
            { type: 'column', id: 'c5', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [{ type: 'grid', id: 'w5', name: 'grid', layoutProps: { widgetHeight: 6, variant: 'data-table', label: 'Sales Grid' } }] },
          ],
        },
      ],
    },
  },
  {
    id: 'sec-analytics',
    type: 'section',
    label: 'Sales Analytics',
    desc: 'Trend Line + Category Donut',
    layoutProps: { label: 'Sales Analytics' },
    template: {
      type: 'section',
      id: 'sec-analytics',
      name: 'section',
      widgets: [
        { type: 'header', id: 'hdr', name: 'header', value: 'Sales Analytics' },
        {
          type: 'row',
          id: 'r1',
          name: 'row',
          widgets: [
            { type: 'column', id: 'c1', name: 'column', layoutProps: { columnWidth: 7 }, widgets: [{ type: 'chart', id: 'w1', name: 'chart', layoutProps: { variant: 'line-chart', metric: 'revenue', label: 'Monthly Revenue Trend' } }] },
            { type: 'column', id: 'c2', name: 'column', layoutProps: { columnWidth: 5 }, widgets: [{ type: 'chart', id: 'w2', name: 'chart', layoutProps: { variant: 'donut-chart', dimension: 'category', label: 'Category Share' } }] },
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

const CHART_ITEMS: PaletteBlock[] = [
  { id: 'kpi', type: 'chart', label: 'Big Number KPI', desc: 'Single metric summary', layoutProps: { columnWidth: 6, label: 'Total Revenue', variant: 'kpi' as BiWidgetVariant, metric: 'revenue' } },
  { id: 'bar', type: 'chart', label: 'Bar Chart', desc: 'Compare by dimension', layoutProps: { columnWidth: 6, label: 'Revenue by Region', variant: 'bar-chart' as BiWidgetVariant, dimension: 'region' } },
  { id: 'line', type: 'chart', label: 'Time-Series Line', desc: 'Monthly trend line', layoutProps: { columnWidth: 6, label: 'Revenue Trend', variant: 'line-chart' as BiWidgetVariant } },
  { id: 'donut', type: 'chart', label: 'Pie / Donut', desc: 'Category share', layoutProps: { columnWidth: 6, label: 'Category Share', variant: 'donut-chart' as BiWidgetVariant, dimension: 'category' } },
  { id: 'grid', type: 'grid', label: 'Data Grid Table', desc: 'Detailed records grid', layoutProps: { widgetHeight: 6, label: 'Sales Grid', variant: 'data-table' as BiWidgetVariant } },
];

const LAYOUT_ITEMS: PaletteBlock[] = [
  { id: 'col-4', type: 'column', label: 'Column (4/12)', desc: 'Span 4 of 12 cols', layoutProps: { columnWidth: 4 } },
  { id: 'col-6', type: 'column', label: 'Column (6/12)', desc: 'Span 6 of 12 cols', layoutProps: { columnWidth: 6 } },
  { id: 'col-12', type: 'column', label: 'Column (12/12)', desc: 'Span 12 of 12 cols', layoutProps: { columnWidth: 12 } },
];

const DEFAULT_FILTER_CHIPS: FilterPreset[] = [
  { id: 'f-30d', label: 'dateRange: 30d', key: 'dateRange', value: '30d' },
  { id: 'f-north', label: 'region: North', key: 'region', value: 'North' },
  { id: 'f-saas', label: 'category: SaaS', key: 'category', value: 'SaaS' },
];

@Component({
  selector: 'app-widget-palette',
  standalone: true,
  imports: [BiDraggableDirective],
  templateUrl: './widget-palette.component.html',
  styleUrl: './widget-palette.component.scss',
})
export class WidgetPaletteComponent {
  readonly store = inject(BiDashboardStore);
  readonly tab = signal<'charts' | 'sections' | 'layout'>('charts');
  readonly chartItems = CHART_ITEMS;
  readonly sectionTemplates = SECTION_TEMPLATES;
  readonly layoutItems = LAYOUT_ITEMS;

  readonly filterChips = signal<FilterPreset[]>(DEFAULT_FILTER_CHIPS);
  readonly customKey = signal<keyof BiFilterState>('region');
  readonly customValue = signal('East');

  createCustomFilter() {
    const key = this.customKey();
    const val = this.customValue().trim();
    if (!val) return;

    const id = `custom-${crypto.randomUUID().slice(0, 6)}`;
    this.filterChips.update((list) => [
      ...list,
      { id, key, value: val, label: `${key}: ${val}`, custom: true },
    ]);
    this.customValue.set('');
  }

  removePaletteFilter(id: string) {
    this.filterChips.update((list) => list.filter((f) => f.id !== id));
  }

  toNodePayload(item: PaletteBlock): DragPayload {
    return {
      source: 'palette-node',
      type: item.type,
      name: item.type,
      layoutProps: { ...item.layoutProps },
      ...(item.template ? { template: item.template } : {}),
    };
  }

  toFilterPayload(f: { key: keyof BiFilterState; value: string }): DragPayload {
    return { source: 'palette-filter', filterKey: f.key, filterValue: f.value };
  }
}
