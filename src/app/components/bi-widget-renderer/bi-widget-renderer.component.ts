import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import { BiDataRow, getPaletteColors, hexToRgba } from '../../store/bi.model';

const AVG_METRICS = new Set(['growthPct', 'growth', 'roiPct', 'csatPct', 'avgHours']);
const CURRENCY_METRICS = new Set(['revenue', 'spend']);
const PCT_METRICS = new Set(['growthPct', 'growth', 'roiPct', 'csatPct']);

@Component({
  selector: 'app-bi-widget-renderer',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './bi-widget-renderer.component.html',
  styleUrl: './bi-widget-renderer.component.scss',
})
export class BiWidgetRendererComponent {
  private readonly store = inject(BiDashboardStore);

  readonly widgetId = input<string | undefined>(undefined);
  readonly datasetId = input<string | undefined>(undefined);
  readonly variant = input<string>('kpi');
  readonly metric = input<string>('revenue');
  readonly secondaryMetric = input<string | undefined>(undefined);
  readonly dimension = input<string>('region');
  readonly columnDimension = input<string>('category');
  readonly colorPalette = input<string | undefined>(undefined);
  readonly text = input<string>('');
  readonly externalRows = input<BiDataRow[] | undefined>(undefined);
  readonly externalCrossFilter = input<{ dimension: string; value: string } | null | undefined>(undefined);
  readonly crossFilterToggle = output<{ dimension: string; value: string }>();

  readonly paletteColors = computed(() =>
    getPaletteColors(this.colorPalette() || this.store.colorPalette())
  );

  readonly areaGradId = computed(() => `biAreaGrad-${this.widgetId() ?? 'preview'}`);

  heatRgba(alpha: number): string {
    return hexToRgba(this.paletteColors()[0], alpha);
  }

  readonly gridSearch = signal('');
  readonly sortCol = signal<string | null>(null);
  readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly visibleLimit = signal(25);

  readonly dataset = computed(() => this.store.datasetStore.getDatasetById(this.datasetId()));

  readonly resolvedMetric = computed(() => {
    const ds = this.dataset();
    const raw = this.metric() === 'growth' ? 'growthPct' : this.metric();
    if (ds.columns.some((c) => c.name === raw)) return raw;
    return ds.primaryMetric ?? ds.columns.find((c) => c.type === 'number')?.name ?? 'revenue';
  });

  readonly resolvedSecondaryMetric = computed(() => {
    const ds = this.dataset();
    const primary = this.resolvedMetric();
    const explicit = this.secondaryMetric();
    if (explicit && ds.columns.some((c) => c.name === explicit)) return explicit;
    const alt = ds.columns.find((c) => c.type === 'number' && c.name !== primary && c.name !== 'daysAgo');
    return alt?.name ?? primary;
  });

  readonly resolvedDimension = computed(() => {
    const ds = this.dataset();
    const raw = this.dimension();
    if (ds.columns.some((c) => c.name === raw)) return raw;
    return ds.defaultDimension ?? ds.columns.find((c) => c.type === 'string' && c.name !== 'id')?.name ?? 'region';
  });

  readonly resolvedColumnDimension = computed(() => {
    const ds = this.dataset();
    const rowDim = this.resolvedDimension();
    const raw = this.columnDimension();
    if (raw !== rowDim && ds.columns.some((c) => c.name === raw)) return raw;
    const alt = ds.columns.find((c) => c.type === 'string' && c.name !== 'id' && c.name !== rowDim);
    return alt?.name ?? 'category';
  });

  readonly records = computed(() => {
    const ext = this.externalRows();
    if (ext !== undefined) return ext;
    return this.store.getDatasetRowsForWidget(this.datasetId(), this.widgetId(), this.resolvedMetric()).rows;
  });

  readonly tableColumns = computed(() =>
    this.dataset()
      .columns.filter((c) => c.name !== 'id' && c.name !== 'daysAgo')
      .map((c) => c.name)
  );

  readonly filteredSortedTableRows = computed(() => {
    const q = this.gridSearch().trim().toLowerCase();
    const col = this.sortCol();
    const dir = this.sortDir();

    let list = this.records();
    if (q) {
      list = list.filter((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(q)));
    }
    if (col) {
      list = [...list].sort((a, b) => {
        const av = a[col];
        const bv = b[col];
        if (typeof av === 'number' && typeof bv === 'number') {
          return dir === 'asc' ? av - bv : bv - av;
        }
        return dir === 'asc'
          ? String(av ?? '').localeCompare(String(bv ?? ''))
          : String(bv ?? '').localeCompare(String(av ?? ''));
      });
    }
    return list;
  });

  readonly visibleTableRows = computed(() => this.filteredSortedTableRows().slice(0, this.visibleLimit()));
  readonly remainingRows = computed(() =>
    Math.max(0, this.filteredSortedTableRows().length - this.visibleLimit())
  );

  loadMoreRows() {
    this.visibleLimit.update((n) => n + 25);
  }

  toggleSort(col: string) {
    if (this.sortCol() === col) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortCol.set(col);
      this.sortDir.set('desc');
    }
  }

  onCrossFilter(dim: string, value: string) {
    if (this.externalRows() !== undefined) {
      this.crossFilterToggle.emit({ dimension: dim, value });
      return;
    }
    this.store.toggleCrossFilter(dim, value);
  }

  onTableRowClick(row: Record<string, string | number>) {
    const dim = this.resolvedDimension();
    const val = row[dim];
    if (val !== undefined && val !== null) {
      this.onCrossFilter(dim, String(val));
    }
  }

  isCrossFiltered(dim: string, value: string): boolean {
    const cf = this.externalRows() !== undefined ? this.externalCrossFilter() : this.store.crossFilter();
    return cf?.dimension === dim && cf.value === value;
  }

  formatVal(val: number, metricName = this.resolvedMetric()): string {
    if (CURRENCY_METRICS.has(metricName)) {
      return '$' + Math.round(val).toLocaleString('en-US');
    }
    if (PCT_METRICS.has(metricName)) {
      return `${val.toFixed(1)}%`;
    }
    if (metricName === 'avgHours') {
      return `${val.toFixed(1)}h`;
    }
    return Math.round(val).toLocaleString('en-US');
  }

  formatCell(val: string | number | undefined, col: string): string {
    if (val === undefined || val === null) return '-';
    if (typeof val === 'number') return this.formatVal(val, col);
    return String(val);
  }

  readonly kpiSummary = computed(() => {
    const list = this.records();
    const met = this.resolvedMetric();
    const isAvg = AVG_METRICS.has(met);
    const total = list.reduce((s, r) => s + Number(r[met] ?? 0), 0);
    const value = isAvg ? (list.length ? total / list.length : 0) : total;
    return {
      formatted: this.formatVal(value, met),
      isPositive: isAvg && value > 0,
      subtitle: `${isAvg ? 'AVG' : 'SUM'}(${met}) · ${list.length} rows · ${this.dataset().label ?? this.dataset().name}`,
    };
  });

  readonly dimensionBars = computed(() => {
    const dim = this.resolvedDimension();
    const met = this.resolvedMetric();
    const isAvg = AVG_METRICS.has(met);
    const totals = new Map<string, { sum: number; count: number }>();

    for (const r of this.records()) {
      const key = String(r[dim] ?? 'Other');
      const cur = totals.get(key) ?? { sum: 0, count: 0 };
      cur.sum += Number(r[met] ?? 0);
      cur.count += 1;
      totals.set(key, cur);
    }

    const entries = Array.from(totals.entries()).map(([label, agg]) => ({
      label,
      value: isAvg ? agg.sum / agg.count : agg.sum,
    }));
    const max = Math.max(...entries.map((e) => e.value), 1);
    return entries.map((e) => ({ ...e, pct: (e.value / max) * 100 }));
  });

  readonly stackedBars = computed(() => {
    const dim = this.resolvedDimension();
    const m1 = this.resolvedMetric();
    const m2 = this.resolvedSecondaryMetric();
    const grouped = new Map<string, { v1: number; v2: number }>();

    for (const r of this.records()) {
      const key = String(r[dim] ?? 'Other');
      const cur = grouped.get(key) ?? { v1: 0, v2: 0 };
      cur.v1 += Number(r[m1] ?? 0);
      cur.v2 += Number(r[m2] ?? 0);
      grouped.set(key, cur);
    }

    const items = Array.from(grouped.entries()).map(([label, v]) => ({ label, ...v }));
    const max = Math.max(...items.flatMap((i) => [i.v1, i.v2]), 1);
    return items.map((i) => ({
      ...i,
      h1: (i.v1 / max) * 100,
      h2: (i.v2 / max) * 100,
    }));
  });

  readonly lineCoords = computed(() => {
    const list = this.records();
    if (list.length < 2) return [];
    const met = this.resolvedMetric();
    const vals = list.map((r) => Number(r[met] ?? 0));
    const max = Math.max(...vals, 1);
    const min = Math.min(...vals, 0);
    const span = Math.max(max - min, 1);
    return list.map((r, i) => {
      const val = Number(r[met] ?? 0);
      return {
        label: String(r['month'] ?? r['id'] ?? i + 1),
        value: val,
        x: 16 + (i * 268) / (list.length - 1),
        y: 92 - ((val - min) / span) * 74,
      };
    });
  });

  readonly linePoints = computed(() => this.lineCoords().map((p) => `${p.x},${p.y}`).join(' '));

  readonly areaPath = computed(() => {
    const pts = this.lineCoords();
    if (pts.length < 2) return '';
    const linePart = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    return `${linePart} L ${pts[pts.length - 1].x} 98 L ${pts[0].x} 98 Z`;
  });

  readonly dimensionSlices = computed(() => {
    const dim = this.resolvedDimension();
    const met = this.resolvedMetric();
    const totals = new Map<string, number>();
    let grand = 0;

    for (const r of this.records()) {
      const key = String(r[dim] ?? 'Other');
      const val = Number(r[met] ?? 0);
      totals.set(key, (totals.get(key) ?? 0) + val);
      grand += val;
    }

    const colors = this.paletteColors();
    const circumference = 2 * Math.PI * 34;
    let offset = 0;
    return Array.from(totals.entries()).map(([label, val], idx) => {
      const pct = grand ? (val / grand) * 100 : 0;
      const dash = (pct / 100) * circumference;
      const slice = {
        label,
        val,
        pct,
        color: colors[idx % colors.length],
        dashArray: `${dash} ${circumference}`,
        dashOffset: -offset,
      };
      offset += dash;
      return slice;
    });
  });

  readonly donutTotal = computed(() => {
    const met = this.resolvedMetric();
    const sum = this.records().reduce((s, r) => s + Number(r[met] ?? 0), 0);
    return this.formatVal(sum, met);
  });

  readonly scatterPoints = computed(() => {
    const list = this.records();
    const dim = this.resolvedDimension();
    const yMet = this.resolvedMetric();
    const xMet = this.resolvedSecondaryMetric();
    const maxX = Math.max(...list.map((r) => Number(r[xMet] ?? 0)), 1);
    const maxY = Math.max(...list.map((r) => Number(r[yMet] ?? 0)), 1);
    const dimKeys = Array.from(new Set(list.map((r) => String(r[dim] ?? 'Other'))));

    const colors = this.paletteColors();
    return list.map((r, i) => {
      const xv = Number(r[xMet] ?? 0);
      const yv = Number(r[yMet] ?? 0);
      const dimVal = String(r[dim] ?? 'Other');
      const cIdx = dimKeys.indexOf(dimVal);
      return {
        id: String(r['id'] ?? i),
        label: dimVal,
        month: String(r['month'] ?? ''),
        xv,
        yv,
        cx: 24 + (xv / maxX) * 252,
        cy: 95 - (yv / maxY) * 76,
        color: colors[cIdx % colors.length],
      };
    });
  });

  readonly funnelStages = computed(() => {
    const colors = this.paletteColors();
    const sorted = [...this.dimensionBars()].sort((a, b) => b.value - a.value);
    const top = Math.max(sorted[0]?.value ?? 1, 1);
    return sorted.map((s, idx) => ({
      ...s,
      shareOfTop: (s.value / top) * 100,
      widthPct: Math.max(26, (s.value / top) * 100),
      color: colors[idx % colors.length],
    }));
  });

  readonly heatmapMatrix = computed(() => {
    const rowDim = this.resolvedDimension();
    const colDim = this.resolvedColumnDimension();
    const met = this.resolvedMetric();
    const rowsSet = new Set<string>();
    const colsSet = new Set<string>();
    const cellMap = new Map<string, number>();

    for (const r of this.records()) {
      const rk = String(r[rowDim] ?? 'Other');
      const ck = String(r[colDim] ?? 'Other');
      rowsSet.add(rk);
      colsSet.add(ck);
      const key = `${rk}::${ck}`;
      cellMap.set(key, (cellMap.get(key) ?? 0) + Number(r[met] ?? 0));
    }

    const rowKeys = Array.from(rowsSet);
    const colKeys = Array.from(colsSet);
    const maxVal = Math.max(...cellMap.values(), 1);

    return {
      rowDim,
      colDim,
      colKeys,
      rows: rowKeys.map((rk) => ({
        rowKey: rk,
        cells: colKeys.map((ck) => {
          const val = cellMap.get(`${rk}::${ck}`) ?? 0;
          return {
            colKey: ck,
            val,
            intensity: val > 0 ? 0.14 + (val / maxVal) * 0.76 : 0.04,
          };
        }),
      })),
    };
  });

  readonly pivotMatrix = computed(() => {
    const hm = this.heatmapMatrix();
    const colTotals = hm.colKeys.map((ck) =>
      hm.rows.reduce((sum, r) => sum + (r.cells.find((c) => c.colKey === ck)?.val ?? 0), 0)
    );
    const rows = hm.rows.map((r) => ({
      ...r,
      rowTotal: r.cells.reduce((sum, c) => sum + c.val, 0),
    }));
    const grandTotal = rows.reduce((sum, r) => sum + r.rowTotal, 0);
    return { ...hm, rows, colTotals, grandTotal };
  });

  readonly scorecardRows = computed(() => {
    const dim = this.resolvedDimension();
    const m1 = this.resolvedMetric();
    const m2 = this.resolvedSecondaryMetric();
    const isAvg1 = AVG_METRICS.has(m1);
    const isAvg2 = AVG_METRICS.has(m2);
    const map = new Map<string, { count: number; s1: number; s2: number }>();

    for (const r of this.records()) {
      const key = String(r[dim] ?? 'Other');
      const cur = map.get(key) ?? { count: 0, s1: 0, s2: 0 };
      cur.count += 1;
      cur.s1 += Number(r[m1] ?? 0);
      cur.s2 += Number(r[m2] ?? 0);
      map.set(key, cur);
    }

    const list = Array.from(map.entries()).map(([label, a]) => ({
      label,
      count: a.count,
      v1: isAvg1 ? a.s1 / a.count : a.s1,
      v2: isAvg2 ? a.s2 / a.count : a.s2,
    }));
    const max1 = Math.max(...list.map((i) => i.v1), 1);
    return {
      dim,
      m1,
      m2,
      rows: list.map((i) => ({ ...i, pct: (i.v1 / max1) * 100 })),
    };
  });
}
