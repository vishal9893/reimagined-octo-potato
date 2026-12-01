import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { BiDashboardStore } from '../store/bi-dashboard.store';

@Component({
  selector: 'app-bi-widget-renderer',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe],
  template: `
    @switch (variant()) {
      @case ('header') {
        <div class="header-widget">{{ text() || 'Section Header' }}</div>
      }

      @case ('markdown') {
        <div class="md-widget">{{ text() || 'Add notes or insights here.' }}</div>
      }

      @case ('kpi') {
        <div class="kpi-box">
          @if (metric() === 'orders') {
            <div class="kpi-value">{{ totalOrders() | number }}</div>
            <div class="kpi-sub">Total Orders ({{ records().length }} periods)</div>
          } @else if (metric() === 'growth') {
            <div class="kpi-value positive">+{{ avgGrowth() | number:'1.1-1' }}%</div>
            <div class="kpi-sub">Avg Period Growth</div>
          } @else {
            <div class="kpi-value">{{ totalRevenue() | currency:'USD':'symbol':'1.0-0' }}</div>
            <div class="kpi-sub">Gross Revenue</div>
          }
        </div>
      }

      @case ('bar-chart') {
        <div class="chart-wrap">
          @for (bar of dimensionBars(); track bar.label) {
            <div
              class="bar-row clickable"
              [class.selected]="isCrossFiltered('region', bar.label)"
              title="Click to cross-filter dashboard"
              (click)="onCrossFilter('region', bar.label)"
            >
              <span class="bar-label">{{ bar.label }}</span>
              <div class="bar-track">
                <div class="bar-fill" [style.width.%]="bar.pct"></div>
              </div>
              <span class="bar-val">
                @if (metric() === 'orders') {
                  {{ bar.value | number }}
                } @else {
                  {{ bar.value | currency:'USD':'symbol':'1.0-0' }}
                }
              </span>
            </div>
          } @empty {
            <div class="no-data">No data for current filters</div>
          }
        </div>
      }

      @case ('line-chart') {
        <div class="line-wrap">
          @if (records().length > 1) {
            <svg viewBox="0 0 300 110" class="svg-chart">
              <polyline fill="none" stroke="#20a7c9" stroke-width="3" [attr.points]="linePoints()" />
              @for (pt of lineCoords(); track pt.label) {
                <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="4" fill="#0e7490" />
              }
            </svg>
            <div class="x-labels">
              @for (r of records(); track r.id) {
                <span>{{ r.month }}</span>
              }
            </div>
          } @else {
            <div class="no-data">Need at least 2 records for trend</div>
          }
        </div>
      }

      @case ('donut-chart') {
        <div class="donut-wrap">
          @for (slice of dimensionSlices(); track slice.label) {
            <div
              class="slice-row clickable"
              [class.selected]="isCrossFiltered('category', slice.label)"
              title="Click to cross-filter dashboard"
              (click)="onCrossFilter('category', slice.label)"
            >
              <span class="dot" [style.background]="slice.color"></span>
              <span class="slice-name">{{ slice.label }}</span>
              <span class="slice-pct">{{ slice.pct | number:'1.0-0' }}%</span>
            </div>
          } @empty {
            <div class="no-data">No data</div>
          }
        </div>
      }

      @case ('data-table') {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Region</th>
                <th>Category</th>
                <th class="num">Orders</th>
                <th class="num">Revenue</th>
              </tr>
            </thead>
            <tbody>
              @for (row of records(); track row.id) {
                <tr>
                  <td>{{ row.month }}</td>
                  <td>{{ row.region }}</td>
                  <td>{{ row.category }}</td>
                  <td class="num">{{ row.orders }}</td>
                  <td class="num">{{ row.revenue | currency:'USD':'symbol':'1.0-0' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="no-data">No matching records</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
  styles: `
    .header-widget { font-size: 1.05rem; font-weight: 700; color: #0f172a; padding: 4px 0; }
    .md-widget { font-size: 0.86rem; color: #475569; line-height: 1.45; background: #f8fafc; padding: 8px; border-radius: 6px; }
    .kpi-box { padding: 6px 2px; }
    .kpi-value { font-size: 1.75rem; font-weight: 700; color: #0f172a; }
    .kpi-value.positive { color: #059669; }
    .kpi-sub { font-size: 0.78rem; color: #64748b; margin-top: 2px; }
    .chart-wrap { display: flex; flex-direction: column; gap: 8px; padding-top: 4px; }
    .bar-row { display: grid; grid-template-columns: 64px 1fr 72px; align-items: center; gap: 8px; font-size: 0.8rem; padding: 3px 4px; border-radius: 4px; }
    .clickable { cursor: pointer; }
    .clickable:hover { background: #f1f5f9; }
    .clickable.selected { background: #ecfeff; outline: 1px solid #20a7c9; }
    .bar-track { height: 12px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: #20a7c9; border-radius: 999px; transition: width 0.25s ease; }
    .bar-val { text-align: right; font-weight: 600; }
    .svg-chart { width: 100%; height: 110px; }
    .x-labels { display: flex; justify-content: space-between; font-size: 0.72rem; color: #64748b; margin-top: 4px; }
    .donut-wrap { display: flex; flex-direction: column; gap: 7px; padding-top: 4px; }
    .slice-row { display: flex; align-items: center; gap: 8px; font-size: 0.82rem; padding: 3px 6px; border-radius: 4px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .slice-pct { margin-left: auto; font-weight: 600; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
    th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
    th { color: #475569; font-weight: 600; }
    .num { text-align: right; }
    .no-data { font-size: 0.8rem; color: #94a3b8; text-align: center; padding: 12px; }
  `,
})
export class BiWidgetRendererComponent {
  private readonly store = inject(BiDashboardStore);

  readonly widgetId = input<string | undefined>(undefined);
  readonly variant = input<string>('kpi');
  readonly metric = input<string>('revenue');
  readonly dimension = input<string>('region');
  readonly text = input<string>('');

  readonly records = computed(() => this.store.getRecordsForWidget(this.widgetId()));

  onCrossFilter(dim: 'region' | 'category', value: string) {
    this.store.toggleCrossFilter(dim, value);
  }

  isCrossFiltered(dim: 'region' | 'category', value: string): boolean {
    const cf = this.store.crossFilter();
    return cf?.dimension === dim && cf.value === value;
  }

  readonly totalRevenue = computed(() => this.records().reduce((s, r) => s + r.revenue, 0));
  readonly totalOrders = computed(() => this.records().reduce((s, r) => s + r.orders, 0));
  readonly avgGrowth = computed(() => {
    const list = this.records();
    return list.length ? list.reduce((s, r) => s + r.growthPct, 0) / list.length : 0;
  });

  readonly dimensionBars = computed(() => {
    const dim = this.dimension() as 'region' | 'category' | 'month';
    const met = this.metric() === 'orders' ? 'orders' : 'revenue';
    const totals = new Map<string, number>();
    for (const r of this.records()) {
      const key = r[dim] ?? r.region;
      totals.set(key, (totals.get(key) ?? 0) + r[met]);
    }
    const max = Math.max(...totals.values(), 1);
    return Array.from(totals.entries()).map(([label, value]) => ({
      label,
      value,
      pct: (value / max) * 100,
    }));
  });

  readonly lineCoords = computed(() => {
    const list = this.records();
    if (list.length < 2) return [];
    const met = this.metric() === 'orders' ? 'orders' : 'revenue';
    const max = Math.max(...list.map((r) => r[met]), 1);
    return list.map((r, i) => ({
      label: r.month,
      x: 15 + (i * 270) / (list.length - 1),
      y: 95 - (r[met] / max) * 80,
    }));
  });

  readonly linePoints = computed(() => this.lineCoords().map((p) => `${p.x},${p.y}`).join(' '));

  readonly dimensionSlices = computed(() => {
    const dim = this.dimension() as 'region' | 'category' | 'month';
    const colors = ['#20a7c9', '#7c3aed', '#059669', '#f59e0b'];
    const totals = new Map<string, number>();
    let grand = 0;
    for (const r of this.records()) {
      const key = r[dim] ?? r.category;
      totals.set(key, (totals.get(key) ?? 0) + r.revenue);
      grand += r.revenue;
    }
    return Array.from(totals.entries()).map(([label, val], idx) => ({
      label,
      pct: grand ? (val / grand) * 100 : 0,
      color: colors[idx % colors.length],
    }));
  });
}
