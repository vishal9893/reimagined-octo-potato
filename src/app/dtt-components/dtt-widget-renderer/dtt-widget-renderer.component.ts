import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import {
  AVG_METRICS,
  aggregateDimensionBars,
  aggregateStackedBars,
  buildDonutSlices,
  buildLineCoordinates,
  buildMatrixGrid,
  buildScatterPoints,
  buildScorecardRows,
  formatMetricValue,
} from '../../dtt-core/dtt-utils/dtt-widget-aggregators.util';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import {
  DttDataRow,
  DttDrillStep,
  LayoutProps,
  NodeType,
  getPaletteColors,
  hexToRgba,
  resolveNextDrillDimension,
  resolveWidgetConfig,
} from '../../dtt-store/dtt.model';

@Component({
  selector: 'dtt-widget-renderer',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './dtt-widget-renderer.component.html',
  styleUrl: './dtt-widget-renderer.component.scss',
})
export class DttWidgetRendererComponent {
  private readonly store = inject(DttDashboardStore);

  readonly widgetId = input<string | undefined>(undefined);
  readonly nodeType = input<NodeType | undefined>(undefined);
  readonly layoutProps = input<LayoutProps | undefined>(undefined);
  readonly colorPalette = input<string | undefined>(undefined);
  readonly externalRows = input<DttDataRow[] | undefined>(undefined);
  readonly externalCrossFilter = input<{ dimension: string; value: string } | null | undefined>(undefined);
  readonly externalDrillSteps = input<DttDrillStep[] | undefined>(undefined);
  readonly crossFilterToggle = output<{ dimension: string; value: string }>();
  readonly drillPush = output<DttDrillStep>();
  readonly drillPop = output<number>();

  readonly interactionMode = signal<'drill' | 'cross'>('drill');

  readonly drillSteps = computed<DttDrillStep[]>(() => {
    const ext = this.externalDrillSteps();
    if (ext !== undefined) return ext;
    const id = this.widgetId();
    return id ? this.store.getWidgetDrillSteps(id) : [];
  });

  readonly config = computed(() =>
    resolveWidgetConfig(
      this.layoutProps(),
      this.nodeType(),
      this.colorPalette() || this.store.colorPalette()
    )
  );
  readonly variant = computed(() => this.config().variant);
  readonly paletteColors = computed(() =>
    getPaletteColors(this.colorPalette() || this.config().colorPalette)
  );

  readonly areaGradId = computed(() => `dttAreaGrad-${this.widgetId() ?? 'preview'}`);

  heatRgba(alpha: number): string {
    return hexToRgba(this.paletteColors()[0], alpha);
  }

  readonly gridSearch = signal('');
  readonly sortCol = signal<string | null>(null);
  readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly visibleLimit = signal(25);

  readonly dataset = computed(() => this.store.datasetStore.getDatasetById(this.config().datasetId));

  readonly resolvedMetric = computed(() => {
    const ds = this.dataset();
    const cfgMetric = this.config().metric;
    const raw = cfgMetric === 'growth' ? 'growthPct' : cfgMetric;
    if (ds.columns.some((c) => c.name === raw)) return raw;
    return ds.primaryMetric ?? ds.columns.find((c) => c.type === 'number')?.name ?? 'revenue';
  });

  readonly resolvedSecondaryMetric = computed(() => {
    const ds = this.dataset();
    const primary = this.resolvedMetric();
    const explicit = this.config().secondaryMetric;
    if (explicit && ds.columns.some((c) => c.name === explicit)) return explicit;
    const alt = ds.columns.find((c) => c.type === 'number' && c.name !== primary && c.name !== 'daysAgo');
    return alt?.name ?? primary;
  });

  readonly baseDimension = computed(() => {
    const ds = this.dataset();
    const raw = this.config().dimension;
    if (ds.columns.some((c) => c.name === raw)) return raw;
    return ds.defaultDimension ?? ds.columns.find((c) => c.type === 'string' && c.name !== 'id')?.name ?? 'region';
  });

  readonly resolvedDimension = computed(() => {
    const ds = this.dataset();
    const base = this.baseDimension();
    const steps = this.drillSteps();
    if (!steps.length) return base;
    return resolveNextDrillDimension(ds.columns, base, steps) ?? base;
  });

  readonly resolvedColumnDimension = computed(() => {
    const ds = this.dataset();
    const rowDim = this.resolvedDimension();
    const raw = this.config().columnDimension;
    if (raw !== rowDim && ds.columns.some((c) => c.name === raw)) return raw;
    const alt = ds.columns.find((c) => c.type === 'string' && c.name !== 'id' && c.name !== rowDim);
    return alt?.name ?? 'category';
  });

  readonly records = computed(() => {
    const ext = this.externalRows();
    if (ext !== undefined) return ext;
    return this.store.getDatasetRowsForWidget(this.config().datasetId, this.widgetId(), this.resolvedMetric()).rows;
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
    if (this.interactionMode() === 'drill' && this.widgetId()) {
      if (this.externalRows() !== undefined) {
        this.drillPush.emit({ dimension: dim, value });
      } else {
        this.store.pushWidgetDrill(this.widgetId()!, dim, value);
      }
      return;
    }
    if (this.externalRows() !== undefined) {
      this.crossFilterToggle.emit({ dimension: dim, value });
      return;
    }
    this.store.toggleCrossFilter(dim, value);
  }

  onDrillCrumbClick(stepIndex: number) {
    const id = this.widgetId();
    if (!id) return;
    if (this.externalRows() !== undefined) {
      this.drillPop.emit(stepIndex);
    } else {
      this.store.popWidgetDrillTo(id, stepIndex);
    }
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
    return formatMetricValue(val, metricName, this.config().decimals);
  }

  formatCell(val: string | number | undefined, col: string): string {
    if (val === undefined || val === null) return '-';
    if (typeof val === 'number') return this.formatVal(val, col);
    return String(val);
  }

  evaluateThreshold(value: number): 'good' | 'alert' | null {
    const target = this.config().targetValue;
    if (target === undefined) return null;
    const isGood =
      this.config().targetDirection === 'below' ? value <= target : value >= target;
    return isGood ? 'good' : 'alert';
  }

  cellAlertClass(val: string | number | undefined, col: string): string {
    if (typeof val !== 'number') return '';
    const isNum = 'num';
    if (col !== this.resolvedMetric() || this.config().targetValue === undefined) {
      return isNum;
    }
    const status = this.evaluateThreshold(val);
    return status ? `${isNum} cell-${status}` : isNum;
  }

  readonly kpiSummary = computed(() => {
    const list = this.records();
    const met = this.resolvedMetric();
    const isAvg = AVG_METRICS.has(met);
    const total = list.reduce((s, r) => s + Number(r[met] ?? 0), 0);
    const value = isAvg ? (list.length ? total / list.length : 0) : total;
    const target = this.config().targetValue;
    const alertStatus = this.evaluateThreshold(value);
    const targetText =
      target !== undefined
        ? `${alertStatus === 'good' ? '✓ On Target' : '⚠ Alert'} (Target ${this.config().targetDirection === 'below' ? '≤' : '≥'} ${this.formatVal(target, met)})`
        : null;
    return {
      formatted: this.formatVal(value, met),
      alertStatus,
      targetText,
      subtitle: `${isAvg ? 'AVG' : 'SUM'}(${met}) · ${list.length} rows · ${this.dataset().label ?? this.dataset().name}`,
    };
  });

  readonly dimensionBars = computed(() =>
    aggregateDimensionBars(this.records(), this.resolvedDimension(), this.resolvedMetric())
  );

  readonly stackedBars = computed(() =>
    aggregateStackedBars(
      this.records(),
      this.resolvedDimension(),
      this.resolvedMetric(),
      this.resolvedSecondaryMetric()
    )
  );

  readonly lineCoords = computed(() => buildLineCoordinates(this.records(), this.resolvedMetric()));

  readonly linePoints = computed(() => this.lineCoords().map((p) => `${p.x},${p.y}`).join(' '));

  readonly areaPath = computed(() => {
    const pts = this.lineCoords();
    if (pts.length < 2) return '';
    const linePart = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    return `${linePart} L ${pts[pts.length - 1].x} 98 L ${pts[0].x} 98 Z`;
  });

  readonly dimensionSlices = computed(() =>
    buildDonutSlices(this.records(), this.resolvedDimension(), this.resolvedMetric(), this.paletteColors())
  );

  readonly donutTotal = computed(() => {
    const met = this.resolvedMetric();
    const sum = this.records().reduce((s, r) => s + Number(r[met] ?? 0), 0);
    return this.formatVal(sum, met);
  });

  readonly scatterPoints = computed(() =>
    buildScatterPoints(
      this.records(),
      this.resolvedDimension(),
      this.resolvedMetric(),
      this.resolvedSecondaryMetric(),
      this.paletteColors()
    )
  );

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

  readonly heatmapMatrix = computed(() =>
    buildMatrixGrid(
      this.records(),
      this.resolvedDimension(),
      this.resolvedColumnDimension(),
      this.resolvedMetric()
    )
  );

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

  readonly scorecardRows = computed(() =>
    buildScorecardRows(
      this.records(),
      this.resolvedDimension(),
      this.resolvedMetric(),
      this.resolvedSecondaryMetric()
    )
  );
}
