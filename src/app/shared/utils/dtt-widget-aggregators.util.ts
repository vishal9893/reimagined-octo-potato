import { DttDataRow } from '../../features/filters/dtt-filter.registry';

export const AVG_METRICS = new Set(['growthPct', 'growth', 'roiPct', 'csatPct', 'avgHours']);
export const CURRENCY_METRICS = new Set(['revenue', 'spend']);
export const PCT_METRICS = new Set(['growthPct', 'growth', 'roiPct', 'csatPct']);

export function formatMetricValue(val: number, metricName: string, decimals?: number): string {
  const hasCustomDec = decimals !== undefined && !Number.isNaN(decimals);
  if (CURRENCY_METRICS.has(metricName)) {
    return hasCustomDec
      ? '$' + val.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
      : '$' + Math.round(val).toLocaleString('en-US');
  }
  if (PCT_METRICS.has(metricName)) return `${val.toFixed(hasCustomDec ? decimals : 1)}%`;
  if (metricName === 'avgHours') return `${val.toFixed(hasCustomDec ? decimals : 1)}h`;
  return hasCustomDec
    ? val.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : Math.round(val).toLocaleString('en-US');
}

export function aggregateDimensionBars(rows: DttDataRow[], dim: string, metric: string) {
  const isAvg = AVG_METRICS.has(metric);
  const totals = new Map<string, { sum: number; count: number }>();

  for (const r of rows) {
    const key = String(r[dim] ?? 'Other');
    const cur = totals.get(key) ?? { sum: 0, count: 0 };
    cur.sum += Number(r[metric] ?? 0);
    cur.count += 1;
    totals.set(key, cur);
  }

  const entries = Array.from(totals.entries()).map(([label, agg]) => ({
    label,
    value: isAvg ? agg.sum / agg.count : agg.sum,
  }));
  const max = Math.max(...entries.map((e) => e.value), 1);
  return entries.map((e) => ({ ...e, pct: (e.value / max) * 100 }));
}

export function aggregateStackedBars(rows: DttDataRow[], dim: string, m1: string, m2: string) {
  const grouped = new Map<string, { v1: number; v2: number }>();
  for (const r of rows) {
    const key = String(r[dim] ?? 'Other');
    const cur = grouped.get(key) ?? { v1: 0, v2: 0 };
    cur.v1 += Number(r[m1] ?? 0);
    cur.v2 += Number(r[m2] ?? 0);
    grouped.set(key, cur);
  }
  const items = Array.from(grouped.entries()).map(([label, v]) => ({ label, ...v }));
  const max = Math.max(...items.flatMap((i) => [i.v1, i.v2]), 1);
  return items.map((i) => ({ ...i, h1: (i.v1 / max) * 100, h2: (i.v2 / max) * 100 }));
}

export function buildLineCoordinates(rows: DttDataRow[], metric: string) {
  if (rows.length < 2) return [];
  const vals = rows.map((r) => Number(r[metric] ?? 0));
  const max = Math.max(...vals, 1);
  const min = Math.min(...vals, 0);
  const span = Math.max(max - min, 1);
  return rows.map((r, i) => {
    const value = Number(r[metric] ?? 0);
    return {
      label: String(r['month'] ?? r['id'] ?? i + 1),
      value,
      x: 16 + (i * 268) / (rows.length - 1),
      y: 92 - ((value - min) / span) * 74,
    };
  });
}

export function buildDonutSlices(rows: DttDataRow[], dim: string, metric: string, colors: string[]) {
  const totals = new Map<string, number>();
  let grand = 0;
  for (const r of rows) {
    const key = String(r[dim] ?? 'Other');
    const val = Number(r[metric] ?? 0);
    totals.set(key, (totals.get(key) ?? 0) + val);
    grand += val;
  }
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
}

export function buildScatterPoints(
  rows: DttDataRow[],
  dim: string,
  yMet: string,
  xMet: string,
  colors: string[]
) {
  const maxX = Math.max(...rows.map((r) => Number(r[xMet] ?? 0)), 1);
  const maxY = Math.max(...rows.map((r) => Number(r[yMet] ?? 0)), 1);
  const dimKeys = Array.from(new Set(rows.map((r) => String(r[dim] ?? 'Other'))));

  return rows.map((r, i) => {
    const xv = Number(r[xMet] ?? 0);
    const yv = Number(r[yMet] ?? 0);
    const label = String(r[dim] ?? 'Other');
    const cIdx = dimKeys.indexOf(label);
    return {
      id: String(r['id'] ?? i),
      label,
      month: String(r['month'] ?? ''),
      xv,
      yv,
      cx: 24 + (xv / maxX) * 252,
      cy: 95 - (yv / maxY) * 76,
      color: colors[cIdx % colors.length],
    };
  });
}

export function buildMatrixGrid(rows: DttDataRow[], rowDim: string, colDim: string, metric: string) {
  const rowsSet = new Set<string>();
  const colsSet = new Set<string>();
  const cellMap = new Map<string, number>();

  for (const r of rows) {
    const rk = String(r[rowDim] ?? 'Other');
    const ck = String(r[colDim] ?? 'Other');
    rowsSet.add(rk);
    colsSet.add(ck);
    const key = `${rk}::${ck}`;
    cellMap.set(key, (cellMap.get(key) ?? 0) + Number(r[metric] ?? 0));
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
}

export function buildScorecardRows(rows: DttDataRow[], dim: string, m1: string, m2: string) {
  const isAvg1 = AVG_METRICS.has(m1);
  const isAvg2 = AVG_METRICS.has(m2);
  const map = new Map<string, { count: number; s1: number; s2: number }>();

  for (const r of rows) {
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
  return { dim, m1, m2, rows: list.map((i) => ({ ...i, pct: (i.v1 / max1) * 100 })) };
}
