import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { BiDashboardStore } from '../../store/bi-dashboard.store';

@Component({
  selector: 'app-bi-widget-renderer',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe],
  templateUrl: './bi-widget-renderer.component.html',
  styleUrl: './bi-widget-renderer.component.scss',
})
export class BiWidgetRendererComponent {
  private readonly store = inject(BiDashboardStore);

  readonly widgetId = input<string | undefined>(undefined);
  readonly variant = input<string>('kpi');
  readonly metric = input<string>('revenue');
  readonly dimension = input<string>('region');
  readonly text = input<string>('');

  readonly records = computed(() => this.store.getRecordsForWidget(this.widgetId()));
  readonly visibleLimit = signal(25);
  readonly visibleTableRows = computed(() => this.records().slice(0, this.visibleLimit()));
  readonly remainingRows = computed(() => Math.max(0, this.records().length - this.visibleLimit()));

  loadMoreRows() {
    this.visibleLimit.update((n) => n + 25);
  }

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
    const colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'];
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
