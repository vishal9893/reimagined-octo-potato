import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { generateId } from '../../dtt-core/dtt-utils/dtt-id-generator.util';
import { DttDraggableDirective } from '../../dtt-directive/dtt-index';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import {
  DTT_FILTER_DEFINITIONS,
  DttFilterState,
  DttWidgetVariant,
  DragPayload,
  LayoutNodeJson,
  LayoutProps,
} from '../../dtt-store/dtt.model';
import { GridTargetPopoverComponent, PlacementTargetItem } from './dtt-grid-target-popover.component';
import { DttSavedSectionTemplate } from '../../dtt-store/dtt-section-library.store';
export type { DragPayload } from '../../dtt-store/dtt.model';

interface PaletteBlock {
  id: string;
  type: 'section' | 'column' | 'chart' | 'grid';
  icon?: string;
  label: string;
  desc: string;
  layoutProps: LayoutProps;
  template?: LayoutNodeJson;
}

interface FilterPreset {
  id: string;
  label: string;
  key: keyof DttFilterState;
  value: string;
  custom?: boolean;
}

const SECTION_TEMPLATES: PaletteBlock[] = [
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
            { type: 'column', id: 'c1', name: 'column', layoutProps: { columnWidth: 4 }, widgets: [{ type: 'chart', id: 'w1', name: 'chart', layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'revenue', label: 'Total Revenue' } }] },
            { type: 'column', id: 'c2', name: 'column', layoutProps: { columnWidth: 4 }, widgets: [{ type: 'chart', id: 'w2', name: 'chart', layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'orders', label: 'Total Orders' } }] },
            { type: 'column', id: 'c3', name: 'column', layoutProps: { columnWidth: 4 }, widgets: [{ type: 'chart', id: 'w3', name: 'chart', layoutProps: { datasetId: 'ds-sales', variant: 'kpi', metric: 'growth', label: 'Avg Growth %' } }] },
          ],
        },
        {
          type: 'row',
          id: 'r2',
          name: 'row',
          widgets: [
            { type: 'column', id: 'c4', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [{ type: 'chart', id: 'w4', name: 'chart', layoutProps: { datasetId: 'ds-sales', variant: 'area-chart', dimension: 'month', metric: 'revenue', label: 'Revenue Area Trend' } }] },
            { type: 'column', id: 'c5', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [{ type: 'grid', id: 'w5', name: 'grid', layoutProps: { datasetId: 'ds-sales', widgetHeight: 7, variant: 'pivot-grid', dimension: 'region', columnDimension: 'category', metric: 'revenue', label: 'Sales Pivot Grid' } }] },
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
            { type: 'column', id: 'c1', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [{ type: 'chart', id: 'w1', name: 'chart', layoutProps: { datasetId: 'ds-marketing', variant: 'funnel-chart', dimension: 'channel', metric: 'leads', label: 'Lead Funnel by Channel' } }] },
            { type: 'column', id: 'c2', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [{ type: 'chart', id: 'w2', name: 'chart', layoutProps: { datasetId: 'ds-marketing', variant: 'scatter-chart', dimension: 'channel', metric: 'leads', secondaryMetric: 'spend', label: 'Spend vs Leads' } }] },
          ],
        },
        {
          type: 'row',
          id: 'r2',
          name: 'row',
          widgets: [
            { type: 'column', id: 'c3', name: 'column', layoutProps: { columnWidth: 12 }, widgets: [{ type: 'grid', id: 'w3', name: 'grid', layoutProps: { datasetId: 'ds-marketing', widgetHeight: 7, variant: 'data-table', label: 'Marketing Campaigns Grid' } }] },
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
            { type: 'column', id: 'c1', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [{ type: 'chart', id: 'w1', name: 'chart', layoutProps: { datasetId: 'ds-support', variant: 'stacked-bar', dimension: 'priority', metric: 'tickets', secondaryMetric: 'resolved', label: 'Tickets vs Resolved' } }] },
            { type: 'column', id: 'c2', name: 'column', layoutProps: { columnWidth: 6 }, widgets: [{ type: 'chart', id: 'w2', name: 'chart', layoutProps: { datasetId: 'ds-support', variant: 'heatmap', dimension: 'region', columnDimension: 'category', metric: 'tickets', label: 'Tickets Heatmap' } }] },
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

const LAYOUT_ITEMS: PaletteBlock[] = [
  { id: 'col-4', type: 'column', label: 'Column (4/12)', desc: 'Span 4 of 12 cols', layoutProps: { columnWidth: 4 } },
  { id: 'col-6', type: 'column', label: 'Column (6/12)', desc: 'Span 6 of 12 cols', layoutProps: { columnWidth: 6 } },
  { id: 'col-12', type: 'column', label: 'Column (12/12)', desc: 'Span 12 of 12 cols', layoutProps: { columnWidth: 12 } },
];

const DEFAULT_FILTER_CHIPS: FilterPreset[] = [
  { id: 'f-30d', label: 'dateRange: 30d', key: 'dateRange', value: '30d' },
  { id: 'f-north', label: 'region: North', key: 'region', value: 'North' },
  { id: 'f-saas', label: 'category: SaaS', key: 'category', value: 'SaaS' },
  { id: 'f-paid', label: 'channel: Paid Search', key: 'channel', value: 'Paid Search' },
  { id: 'f-high', label: 'priority: High', key: 'priority', value: 'High' },
  { id: 'f-aug', label: 'month: Aug', key: 'month', value: 'Aug' },
  { id: 'f-min', label: 'minValue: 40000', key: 'minValue', value: '40000' },
];

@Component({
  selector: 'dtt-widget-palette',
  standalone: true,
  imports: [DttDraggableDirective, GridTargetPopoverComponent],
  templateUrl: './dtt-widget-palette.component.html',
  styleUrl: './dtt-widget-palette.component.scss',
})
export class WidgetPaletteComponent {
  readonly store = inject(DttDashboardStore);
  readonly tab = signal<'charts' | 'sections' | 'layout'>('charts');
  readonly chartItems = CHART_ITEMS;
  readonly sectionTemplates = SECTION_TEMPLATES;
  readonly layoutItems = LAYOUT_ITEMS;
  readonly filterDefs = DTT_FILTER_DEFINITIONS;

  readonly paletteSearch = signal('');
  readonly datasetFilter = signal<'all' | 'ds-sales' | 'ds-marketing' | 'ds-support'>('all');
  readonly quickSectionName = signal('');
  readonly sectionSavedNote = signal<string | null>(null);

  readonly placementItem = signal<PlacementTargetItem | null>(null);
  readonly placementKey = signal<string | null>(null);
  readonly popoverTop = signal(80);
  readonly popoverLeft = signal(260);
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly filteredChartItems = computed(() => {
    const q = this.paletteSearch().trim().toLowerCase();
    const ds = this.datasetFilter();
    return this.chartItems.filter((item) => {
      if (ds !== 'all' && item.layoutProps.datasetId !== ds) return false;
      if (q && !item.label.toLowerCase().includes(q) && !item.desc.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  openNodePlacement(item: PaletteBlock, event: Event, toggle = false) {
    event.stopPropagation();
    if (item.type === 'section' && item.template) {
      if (toggle) this.store.addSectionFromTemplate(item.template);
      return;
    }
    if (item.type !== 'chart' && item.type !== 'grid') return;

    if (toggle && this.placementKey() === item.id) {
      this.closePlacement();
      return;
    }
    this.openPopover(
      item.id,
      { kind: 'node', nodeType: item.type, label: item.label, layoutProps: { ...item.layoutProps } },
      event.currentTarget as HTMLElement | null
    );
  }

  openFilterPlacement(f: FilterPreset, event: Event, toggle = false) {
    event.stopPropagation();
    if (toggle && this.placementKey() === f.id) {
      this.closePlacement();
      return;
    }
    this.openPopover(
      f.id,
      { kind: 'filter', label: f.label, filterKey: f.key, filterValue: f.value },
      event.currentTarget as HTMLElement | null
    );
  }

  private openPopover(key: string, payload: PlacementTargetItem, anchorEl: HTMLElement | null) {
    this.cancelClosePlacement();
    if (anchorEl && typeof window !== 'undefined') {
      const rect = anchorEl.getBoundingClientRect();
      const left = Math.min(rect.right + 10, window.innerWidth - 392);
      const top = Math.max(12, Math.min(rect.top - 16, window.innerHeight - 430));
      this.popoverLeft.set(left);
      this.popoverTop.set(top);
    }
    this.placementKey.set(key);
    this.placementItem.set(payload);
  }

  scheduleClosePlacement() {
    this.cancelClosePlacement();
    this.closeTimer = setTimeout(() => this.closePlacement(), 180);
  }

  cancelClosePlacement() {
    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  closePlacement() {
    this.cancelClosePlacement();
    this.placementItem.set(null);
    this.placementKey.set(null);
  }

  @HostListener('document:click')
  onDocClick() {
    if (this.placementItem()) this.closePlacement();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closePlacement();
  }

  readonly filterChips = signal<FilterPreset[]>(DEFAULT_FILTER_CHIPS);
  readonly customKey = signal<keyof DttFilterState>('region');
  readonly customValue = signal('East');

  createCustomFilter() {
    const key = this.customKey();
    const val = this.customValue().trim();
    if (!val) return;

    const id = generateId('custom', 6);
    this.filterChips.update((list) => [
      ...list,
      { id, key, value: val, label: `${key}: ${val}`, custom: true },
    ]);
    this.customValue.set('');
  }

  removePaletteFilter(id: string) {
    this.filterChips.update((list) => list.filter((f) => f.id !== id));
  }

  saveActiveSectionToLibrary() {
    const saved = this.store.saveSectionAsTemplate(
      this.store.activeSectionId(),
      this.quickSectionName()
    );
    if (saved) {
      this.quickSectionName.set('');
      this.sectionSavedNote.set(`Saved "${saved.name}"`);
      setTimeout(() => this.sectionSavedNote.set(null), 2200);
    }
  }

  addSavedSection(item: DttSavedSectionTemplate) {
    this.store.addSectionFromTemplate(item.template);
  }

  deleteSavedSection(id: string, name: string, event: Event) {
    event.stopPropagation();
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Remove saved section "${name}" from Sections Library?`)
    ) {
      return;
    }
    this.store.sectionLibrary.deleteSavedSection(id);
  }

  toSavedSectionPayload(item: DttSavedSectionTemplate): DragPayload {
    return {
      source: 'palette-node',
      type: 'section',
      name: 'section',
      layoutProps: { label: item.name },
      template: item.template,
    };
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

  toFilterPayload(f: { key: keyof DttFilterState; value: string }): DragPayload {
    return { source: 'palette-filter', filterKey: f.key, filterValue: f.value };
  }
}
