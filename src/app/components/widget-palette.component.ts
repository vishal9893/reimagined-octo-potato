import { Component, inject, signal } from '@angular/core';
import { BiDraggableDirective } from 'bi-dnd';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import { BiFilterState, BiWidgetVariant, DragPayload, LayoutNodeJson, LayoutProps } from '../store/bi.model';
export type { DragPayload } from '../store/bi.model';

interface PaletteBlock {
  id: string;
  type: 'section' | 'column' | 'chart' | 'grid';
  label: string;
  desc: string;
  layoutProps: LayoutProps;
  template?: LayoutNodeJson;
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

const FILTER_CHIPS: { id: string; label: string; key: keyof BiFilterState; value: string }[] = [
  { id: 'f-30d', label: 'Last 30 Days', key: 'dateRange', value: '30d' },
  { id: 'f-north', label: 'Region: North', key: 'region', value: 'North' },
  { id: 'f-saas', label: 'Category: SaaS', key: 'category', value: 'SaaS' },
];

@Component({
  selector: 'app-widget-palette',
  standalone: true,
  imports: [BiDraggableDirective],
  template: `
    <aside class="builder-palette">
      <div class="tabs">
        <button [class.active]="tab() === 'charts'" (click)="tab.set('charts')">Charts</button>
        <button [class.active]="tab() === 'sections'" (click)="tab.set('sections')">Sections</button>
        <button [class.active]="tab() === 'layout'" (click)="tab.set('layout')">Columns</button>
      </div>

      @if (tab() === 'charts') {
        <button class="create-chart-btn" (click)="store.isChartModalOpen.set(true)">
          + Create Chart
        </button>

        <div class="list">
          @for (item of chartItems; track item.id) {
            <div class="card" [biDraggable]="toNodePayload(item)" biDragHandleSelector=".drag-handle">
              <span class="drag-handle" title="Drag to add">&#x283F;</span>
              <div class="card-info">
                <div class="title">{{ item.label }}</div>
                <div class="desc">{{ item.desc }}</div>
              </div>
            </div>
          }
        </div>
      } @else if (tab() === 'sections') {
        <div class="subhead">Pre-Built Section Layouts</div>
        <div class="list">
          @for (item of sectionTemplates; track item.id) {
            <div class="card is-sec" [biDraggable]="toNodePayload(item)" biDragHandleSelector=".drag-handle">
              <span class="drag-handle" title="Drag section to dashboard">&#x283F;</span>
              <div class="card-info">
                <div class="title">{{ item.label }}</div>
                <div class="desc">{{ item.desc }}</div>
              </div>
            </div>
          }
        </div>
      } @else {
        <div class="list">
          @for (item of layoutItems; track item.id) {
            <div class="card is-col" [biDraggable]="toNodePayload(item)" biDragHandleSelector=".drag-handle">
              <span class="drag-handle" title="Drag to add">&#x283F;</span>
              <div class="card-info">
                <div class="title">{{ item.label }}</div>
                <div class="desc">{{ item.desc }}</div>
              </div>
            </div>
          }
        </div>
      }

      <div class="filter-presets">
        <div class="subhead">Quick Filter Chips</div>
        <div class="list">
          @for (f of filterChips; track f.id) {
            <div class="chip" [biDraggable]="toFilterPayload(f)" biDragHandleSelector=".drag-handle">
              <span class="drag-handle" title="Drag to filter">&#x283F;</span>
              <span>{{ f.label }}</span>
            </div>
          }
        </div>
      </div>
    </aside>
  `,
  styles: `
    .builder-palette {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .tabs { display: grid; grid-template-columns: repeat(3, 1fr); border-bottom: 1px solid #e2e8f0; }
    .tabs button {
      border: none;
      background: transparent;
      padding: 7px 4px;
      font-weight: 600;
      font-size: 0.78rem;
      cursor: pointer;
      color: #64748b;
      border-bottom: 2px solid transparent;
    }
    .tabs button.active { color: #20a7c9; border-bottom-color: #20a7c9; }
    .create-chart-btn {
      width: 100%;
      padding: 8px;
      border: 1px solid #20a7c9;
      background: #ecfeff;
      color: #0e7490;
      border-radius: 6px;
      font-weight: 600;
      font-size: 0.84rem;
      cursor: pointer;
    }
    .list { display: flex; flex-direction: column; gap: 8px; }
    .card {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 9px 10px;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #20a7c9;
      border-radius: 6px;
      background: #f8fafc;
      user-select: none;
    }
    .card.is-col { border-left-color: #7c3aed; background: #f5f3ff; }
    .card.is-sec { border-left-color: #f59e0b; background: #fffbeb; }
    .drag-handle {
      cursor: grab;
      color: #64748b;
      font-size: 1rem;
      line-height: 1;
      padding: 2px 4px;
      border-radius: 4px;
      flex-shrink: 0;
    }
    .drag-handle:hover { background: #e2e8f0; color: #0f172a; }
    .drag-handle:active { cursor: grabbing; }
    .card-info { min-width: 0; }
    .title { font-size: 0.84rem; font-weight: 600; }
    .desc { font-size: 0.72rem; color: #64748b; }
    .subhead { font-size: 0.75rem; font-weight: 700; color: #475569; margin-bottom: 2px; }
    .chip {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px dashed #20a7c9;
      background: #ecfeff;
      color: #0e7490;
      font-size: 0.76rem;
      font-weight: 600;
    }
  `,
})
export class WidgetPaletteComponent {
  readonly store = inject(BiDashboardStore);
  readonly tab = signal<'charts' | 'sections' | 'layout'>('charts');
  readonly chartItems = CHART_ITEMS;
  readonly sectionTemplates = SECTION_TEMPLATES;
  readonly layoutItems = LAYOUT_ITEMS;
  readonly filterChips = FILTER_CHIPS;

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
