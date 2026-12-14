import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

export interface DttDropZoneHandle<T = unknown> {
  readonly element: HTMLElement;
  canAccept: (payload: T) => boolean;
  setHovered: (over: boolean) => void;
  emitDrop: (payload: T) => void;
  getLabel?: () => string;
  getKey?: () => string;
  isInvalid?: () => boolean;
}

export type DttDropPreviewKind =
  | 'chart'
  | 'grid'
  | 'column'
  | 'row'
  | 'section'
  | 'filter';

export interface DttDropLocationPreview {
  top: number;
  left: number;
  width: number;
  height: number;
  label: string;
  badge: string;
  title: string;
  subLabel: string;
  datasetLabel: string;
  kind: DttDropPreviewKind;
  variant: string;
  invalid: boolean;
}

export interface DttDropPulse {
  top: number;
  left: number;
  width: number;
  height: number;
  invalid: boolean;
}

const STYLE_ELEMENT_ID = 'dtt-dnd-directive-styles';
const INZONE_PREVIEW_CLASS = 'dtt-inzone-preview';
const HAS_PREVIEW_CLASS = 'dtt-zone-has-preview';
const SVG_NS = 'http://www.w3.org/2000/svg';

const DTT_DND_STYLES = `
body.dtt-dragging,
body.dtt-dragging * {
  user-select: none !important;
  cursor: grabbing !important;
}

.cdk-drag-preview,
.cdk-drag-preview * {
  pointer-events: none !important;
}

.cdk-drag-preview {
  z-index: 10000 !important;
  border-radius: 8px;
  outline: 2px solid var(--accent);
  box-shadow: 0 16px 34px rgba(15, 23, 42, 0.24), 0 4px 12px rgba(15, 23, 42, 0.12) !important;
  opacity: 0.94;
  transition: none !important;
  animation: dttDragPreviewLift 0.16s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.cdk-drag-animating {
  transition: none !important;
}

.cdk-drag-placeholder {
  opacity: 0.35 !important;
  border-style: dashed !important;
  border-color: var(--accent) !important;
  animation: dttPlaceholderPulse 1.3s ease-in-out infinite;
}

[dttDraggable] {
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.18s ease, border-color 0.18s ease;
}

[data-dtt-draggable] .drag-handle {
  touch-action: none;
  user-select: none;
  cursor: grab;
}

[dttDropZone] {
  transition:
    background-color 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    padding 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    min-height 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    flex-basis 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    color 0.2s ease;
}

[dttDropZone].dtt-drop-over {
  border-color: var(--accent) !important;
  box-shadow: 0 0 0 3px var(--dnd-col-soft), 0 8px 20px rgba(15, 23, 42, 0.08);
}

[dttDropZone].dtt-drop-over.${HAS_PREVIEW_CLASS} {
  position: relative;
}

.col-insert-slot.dtt-drop-over.${HAS_PREVIEW_CLASS} {
  flex: 0 0 215px !important;
  min-height: 158px !important;
  padding: 8px !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: center !important;
  font-size: 0 !important;
}

.row-sort-slot.dtt-drop-over.${HAS_PREVIEW_CLASS} {
  min-height: 152px !important;
  padding: 10px 12px !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
}

.drop-suggestion.dtt-drop-over.${HAS_PREVIEW_CLASS},
.canvas-drop-footer.dtt-drop-over.${HAS_PREVIEW_CLASS} {
  min-height: 162px !important;
  padding: 12px !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 8px !important;
}

.scoped-filter-drop.dtt-drop-over.${HAS_PREVIEW_CLASS},
.level-box.dtt-drop-over.${HAS_PREVIEW_CLASS},
.widget-filter-group.dtt-drop-over.${HAS_PREVIEW_CLASS},
.filter-presets.dtt-drop-over.${HAS_PREVIEW_CLASS} {
  padding-bottom: 10px;
}

.widget-body.dtt-drop-over.${HAS_PREVIEW_CLASS} {
  outline: 2px dashed var(--accent);
  border-radius: 6px;
}

.widget-body.filter-drop-invalid.dtt-drop-over.${HAS_PREVIEW_CLASS} {
  outline-color: var(--status-danger-border) !important;
  border-color: var(--status-danger-border) !important;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--status-danger-border) 25%, transparent) !important;
}

.${INZONE_PREVIEW_CLASS},
.${INZONE_PREVIEW_CLASS} * {
  pointer-events: none !important;
}

.${INZONE_PREVIEW_CLASS} {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 0.78rem;
  animation: dttMockAppear 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.${INZONE_PREVIEW_CLASS}.is-tab-inline {
  width: auto;
  flex-direction: row;
  align-self: flex-end;
  margin-bottom: -2px;
}

.${INZONE_PREVIEW_CLASS}.is-widget-inline {
  margin-bottom: 6px;
}

.${INZONE_PREVIEW_CLASS} .dtt-preview-caption {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--accent);
  color: var(--text-inverse);
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  box-shadow: 0 4px 10px rgba(15, 23, 42, 0.16);
}

.${INZONE_PREVIEW_CLASS}.is-invalid .dtt-preview-caption {
  background: var(--status-danger-text);
}

.dtt-mock-card {
  width: min(100%, 420px);
  border-radius: 8px;
  border: 1.5px solid color-mix(in srgb, var(--accent) 55%, var(--border-strong));
  border-left: 4px solid var(--accent);
  background: var(--bg-surface);
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.12);
  padding: 9px 11px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: left;
}

.dtt-mock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dtt-mock-head-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.dtt-mock-grip {
  color: var(--text-muted);
  font-size: 0.85rem;
  line-height: 1;
}

.dtt-mock-title {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dtt-mock-pills {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.dtt-mock-tag {
  font-size: 0.6rem;
  font-weight: 800;
  text-transform: uppercase;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--bg-accent-soft);
  color: var(--accent-strong);
}

.dtt-mock-ds {
  font-size: 0.6rem;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
}

.dtt-mock-body {
  height: 82px;
  border-radius: 6px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  padding: 8px 10px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.dtt-mock-body.has-gridlines {
  background-image: linear-gradient(to bottom, var(--border-color) 1px, transparent 1px);
  background-size: 100% 24px;
}

.dtt-mock-bars {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  gap: 8px;
}

.dtt-mock-bar-wrap {
  flex: 1;
  max-width: 34px;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
}

.dtt-mock-bar {
  width: 100%;
  border-radius: 4px 4px 2px 2px;
  background: var(--chart-1, var(--accent));
  opacity: 0.88;
}

.dtt-mock-bar.c2 { background: var(--chart-2, var(--accent)); }
.dtt-mock-bar.c3 { background: var(--chart-3, var(--accent)); }
.dtt-mock-bar.c4 { background: var(--chart-4, var(--accent)); }

.dtt-mock-axis-lbl {
  font-size: 0.54rem;
  font-weight: 600;
  color: var(--text-muted);
}

.dtt-mock-pie-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: 100%;
  height: 100%;
}

.dtt-mock-pie-svg {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
}

.dtt-mock-legend {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dtt-mock-legend-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.62rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.dtt-mock-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
}

.dtt-mock-kpi {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
}

.dtt-mock-kpi-val {
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--text-primary);
  line-height: 1.1;
}

.dtt-mock-kpi-delta {
  display: inline-block;
  margin-top: 4px;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--status-success-bg);
  color: var(--status-success-text);
  font-size: 0.62rem;
  font-weight: 700;
}

.dtt-mock-line {
  width: 100%;
  height: 100%;
  display: block;
}

.dtt-mock-table {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 4px;
}

.dtt-mock-trow {
  display: grid;
  grid-template-columns: 1fr 1fr 0.9fr;
  gap: 6px;
  padding: 2px 4px;
  border-radius: 3px;
  font-size: 0.6rem;
  color: var(--text-secondary);
  background: var(--bg-surface);
}

.dtt-mock-trow.is-head {
  background: var(--bg-accent-soft);
  color: var(--accent-strong);
  font-weight: 700;
}

.dtt-mock-row {
  width: min(100%, 440px);
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  border: 1.5px solid color-mix(in srgb, var(--accent) 55%, var(--border-strong));
  background: var(--bg-surface);
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.1);
}

.dtt-mock-row-col {
  height: 50px;
  border-radius: 6px;
  border: 1px dashed var(--border-strong);
  background: var(--bg-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.64rem;
  font-weight: 700;
  color: var(--text-muted);
}

.dtt-mock-tab {
  padding: 8px 14px;
  border-radius: 8px 8px 0 0;
  border: 1px solid var(--accent);
  border-top: 3px solid var(--accent);
  border-bottom: 2px solid var(--bg-surface);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 0.8rem;
  font-weight: 700;
  box-shadow: 0 -2px 10px rgba(15, 23, 42, 0.08);
  white-space: nowrap;
}

.dtt-mock-filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1.5px dashed var(--accent);
  background: var(--bg-surface);
  color: var(--accent-strong);
  font-size: 0.72rem;
  font-weight: 700;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.1);
  max-width: 96%;
}

.dtt-mock-filter-val {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bg-accent-soft);
  border: 1px solid var(--border-strong);
  font-size: 0.68rem;
}

.${INZONE_PREVIEW_CLASS}.is-invalid .dtt-mock-filter-chip {
  border-color: var(--status-danger-border);
  background: var(--status-danger-bg);
  color: var(--status-danger-text);
}

.${INZONE_PREVIEW_CLASS}.is-invalid .dtt-mock-filter-val {
  background: rgba(255, 255, 255, 0.65);
  border-color: var(--status-danger-border);
}

.dtt-drop-confirm-pulse {
  position: fixed;
  pointer-events: none;
  z-index: 9501;
  border-radius: 10px;
  border: 2px solid var(--accent);
  background: color-mix(in srgb, var(--accent) 16%, transparent);
  animation: dttDropConfirmRing 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.dtt-drop-confirm-pulse.is-invalid {
  border-color: var(--status-danger-border);
  background: color-mix(in srgb, var(--status-danger-bg) 45%, transparent);
}

.dtt-drag-status-pill {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 9600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--text-primary);
  color: var(--text-inverse);
  font-size: 0.74rem;
  font-weight: 600;
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.28);
  animation: dttStatusFloatIn 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

.dtt-drag-status-pill .status-badge {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 0.64rem;
}

.dtt-drag-status-pill kbd {
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.16);
  font-family: inherit;
  font-size: 0.66rem;
  font-weight: 700;
}

.scoped-filter-drop,
.widget-filter-hint,
.col-insert-slot,
.section-drop-pill,
.drop-suggestion,
.filter-error-box,
.refresh-error-banner {
  animation: dttSlotReveal 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.tab-item,
.editable-chip,
.inline-chip {
  animation: dttItemLanded 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes dttDragPreviewLift {
  from { opacity: 0.72; box-shadow: 0 4px 10px rgba(15, 23, 42, 0.1); }
  to { opacity: 0.94; box-shadow: 0 16px 34px rgba(15, 23, 42, 0.24), 0 4px 12px rgba(15, 23, 42, 0.12); }
}

@keyframes dttPlaceholderPulse {
  0%, 100% { opacity: 0.32; }
  50% { opacity: 0.56; }
}

@keyframes dttSlotReveal {
  from { opacity: 0; transform: translateY(-3px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes dttItemLanded {
  from { opacity: 0.65; transform: scale(0.94); }
  to { opacity: 1; transform: scale(1); }
}

@keyframes dttMockAppear {
  from { opacity: 0.35; transform: scale(0.96); }
  to { opacity: 1; transform: scale(1); }
}

@keyframes dttDropConfirmRing {
  from { opacity: 0.92; transform: scale(0.99); }
  to { opacity: 0; transform: scale(1.03); }
}

@keyframes dttStatusFloatIn {
  from { opacity: 0; transform: translate(-50%, 8px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}

@media (prefers-reduced-motion: reduce) {
  [dttDraggable],
  [dttDropZone],
  .${INZONE_PREVIEW_CLASS},
  .cdk-drag-preview,
  .cdk-drag-placeholder,
  .dtt-drop-confirm-pulse,
  .dtt-drag-status-pill,
  .scoped-filter-drop,
  .widget-filter-hint,
  .col-insert-slot,
  .section-drop-pill,
  .drop-suggestion,
  .tab-item,
  .editable-chip,
  .inline-chip {
    transition: none !important;
    animation: none !important;
  }
}
`;

interface PayloadPreviewMeta {
  badge: string;
  title: string;
  subLabel: string;
  datasetLabel: string;
  kind: DttDropPreviewKind;
  variant: string;
}

function readLiveWidgetTitle(sourceEl: HTMLElement | null | undefined, fallback: string): string {
  if (!sourceEl) return fallback;
  const inputVal = sourceEl.querySelector<HTMLInputElement>('.label-input')?.value?.trim();
  if (inputVal) return inputVal;
  const titleText = sourceEl.querySelector<HTMLElement>('.chart-title, .title')?.textContent?.trim();
  return titleText || fallback;
}

function readLiveChartVariant(sourceEl: HTMLElement | null | undefined, fallback: string): string {
  if (!sourceEl) return fallback;
  const tagText = sourceEl.querySelector<HTMLElement>('.ds-pill')?.textContent?.trim();
  return tagText || fallback;
}

function resolvePayloadPreviewMeta(
  payload: unknown,
  sourceEl?: HTMLElement | null
): PayloadPreviewMeta {
  if (!payload || typeof payload !== 'object') {
    return {
      badge: 'Drop',
      title: 'Element',
      subLabel: '',
      datasetLabel: '',
      kind: 'chart',
      variant: 'bar',
    };
  }
  const p = payload as {
    source?: string;
    type?: string;
    name?: string;
    nodeId?: string;
    layoutProps?: { label?: unknown; chartType?: unknown; datasetId?: unknown };
    field?: { label?: string; name?: string; type?: string; datasetName?: string; sampleValues?: unknown[] };
    filterKey?: string;
    filterValue?: string;
    chip?: { key?: string; value?: string };
  };

  if (p.source === 'palette-field') {
    const key = p.field?.name ?? p.field?.label ?? 'field';
    const sample = p.field?.sampleValues?.[0];
    const val = sample !== undefined && sample !== null ? String(sample) : 'all';
    return {
      badge: `Field: ${key}`,
      title: key,
      subLabel: p.field?.type === 'number' && val !== 'all' ? `>= ${val}` : val,
      datasetLabel: p.field?.datasetName ?? '',
      kind: 'filter',
      variant: 'field',
    };
  }
  if (p.source === 'palette-filter') {
    return {
      badge: `Filter: ${p.filterKey ?? 'filter'}`,
      title: p.filterKey ?? 'Filter',
      subLabel: p.filterValue ?? 'all',
      datasetLabel: '',
      kind: 'filter',
      variant: 'filter',
    };
  }
  if (p.source === 'scoped-filter') {
    return {
      badge: `Filter: ${p.chip?.key ?? 'filter'}`,
      title: p.chip?.key ?? 'Filter',
      subLabel: p.chip?.value ?? 'all',
      datasetLabel: '',
      kind: 'filter',
      variant: 'scoped',
    };
  }
  if (p.type === 'section') {
    const title = String(p.layoutProps?.label ?? readLiveWidgetTitle(sourceEl, 'New Section Tab'));
    return {
      badge: 'Section Tab',
      title,
      subLabel: 'Tab',
      datasetLabel: '',
      kind: 'section',
      variant: 'section',
    };
  }
  if (p.type === 'column') {
    return {
      badge: 'Column',
      title: 'Column Container',
      subLabel: 'Column',
      datasetLabel: '',
      kind: 'column',
      variant: 'column',
    };
  }
  if (p.type === 'row') {
    return {
      badge: 'Row',
      title: 'Row Section',
      subLabel: 'Row',
      datasetLabel: '',
      kind: 'row',
      variant: 'row',
    };
  }
  if (p.type === 'grid') {
    const title = String(
      p.layoutProps?.label ?? readLiveWidgetTitle(sourceEl, p.nodeId ?? 'Data Grid')
    );
    const ds = String(p.layoutProps?.datasetId ?? readLiveChartVariant(sourceEl, 'Dataset'));
    return {
      badge: 'Grid',
      title,
      subLabel: 'AG Grid',
      datasetLabel: ds,
      kind: 'grid',
      variant: 'grid',
    };
  }

  const chartType = String(p.layoutProps?.chartType ?? 'bar');
  const title = String(
    p.layoutProps?.label ?? readLiveWidgetTitle(sourceEl, p.nodeId ?? 'Chart Widget')
  );
  const ds = String(p.layoutProps?.datasetId ?? readLiveChartVariant(sourceEl, 'Dataset'));
  return {
    badge: 'Chart',
    title,
    subLabel: chartType,
    datasetLabel: ds,
    kind: 'chart',
    variant: chartType,
  };
}

function resolveZoneLabel(handle: DttDropZoneHandle<unknown>): string {
  const explicit = handle.getLabel?.().trim();
  if (explicit) return explicit;
  const el = handle.element;
  const aria = el.getAttribute('aria-label')?.trim() || el.getAttribute('title')?.trim();
  if (aria) return aria;
  const rawText = el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  if (rawText.length > 0 && rawText.length <= 48) return rawText;
  return 'Drop here';
}

function createLineSparkSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 180 60');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'dtt-mock-line');

  const area = document.createElementNS(SVG_NS, 'polygon');
  area.setAttribute('points', '4,56 4,42 38,28 74,34 110,16 144,22 176,8 176,56');
  area.setAttribute('fill', 'color-mix(in srgb, var(--accent) 22%, transparent)');

  const line = document.createElementNS(SVG_NS, 'polyline');
  line.setAttribute('points', '4,42 38,28 74,34 110,16 144,22 176,8');
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'var(--accent)');
  line.setAttribute('stroke-width', '2.5');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');

  svg.append(area, line);
  for (const [cx, cy] of [
    ['4', '42'],
    ['38', '28'],
    ['74', '34'],
    ['110', '16'],
    ['144', '22'],
    ['176', '8'],
  ]) {
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', cx);
    dot.setAttribute('cy', cy);
    dot.setAttribute('r', '3');
    dot.setAttribute('fill', 'var(--accent)');
    svg.appendChild(dot);
  }
  return svg;
}

function createPieSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 42 42');
  svg.setAttribute('class', 'dtt-mock-pie-svg');

  const arcs = [
    { color: 'var(--chart-1, var(--accent))', dash: '38 62', offset: '25' },
    { color: 'var(--chart-2, #10b981)', dash: '32 68', offset: '87' },
    { color: 'var(--chart-3, #f59e0b)', dash: '30 70', offset: '55' },
  ];
  for (const arc of arcs) {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', '21');
    c.setAttribute('cy', '21');
    c.setAttribute('r', '14');
    c.setAttribute('fill', 'transparent');
    c.setAttribute('stroke', arc.color);
    c.setAttribute('stroke-width', '8');
    c.setAttribute('stroke-dasharray', arc.dash);
    c.setAttribute('stroke-dashoffset', arc.offset);
    svg.appendChild(c);
  }
  return svg;
}

function buildElementPreviewMock(preview: DttDropLocationPreview): HTMLElement {
  if (preview.kind === 'filter') {
    const chip = document.createElement('div');
    chip.className = 'dtt-mock-filter-chip';
    const keySpan = document.createElement('span');
    keySpan.textContent = preview.invalid ? `\u26A0 ${preview.title}:` : `${preview.title}:`;
    const valSpan = document.createElement('span');
    valSpan.className = 'dtt-mock-filter-val';
    valSpan.textContent = preview.subLabel || 'all';
    chip.append(keySpan, valSpan);
    return chip;
  }

  if (preview.kind === 'section') {
    const tab = document.createElement('div');
    tab.className = 'dtt-mock-tab';
    tab.textContent = preview.title || 'New Section';
    return tab;
  }

  if (preview.kind === 'row') {
    const row = document.createElement('div');
    row.className = 'dtt-mock-row';
    for (const label of ['Column 1', 'Column 2']) {
      const col = document.createElement('div');
      col.className = 'dtt-mock-row-col';
      col.textContent = label;
      row.appendChild(col);
    }
    return row;
  }

  const card = document.createElement('div');
  card.className = 'dtt-mock-card';

  const head = document.createElement('div');
  head.className = 'dtt-mock-head';

  const left = document.createElement('div');
  left.className = 'dtt-mock-head-left';
  const grip = document.createElement('span');
  grip.className = 'dtt-mock-grip';
  grip.textContent = '\u283F';
  const titleEl = document.createElement('span');
  titleEl.className = 'dtt-mock-title';
  titleEl.textContent = preview.title;
  left.append(grip, titleEl);

  const pills = document.createElement('div');
  pills.className = 'dtt-mock-pills';
  const tagEl = document.createElement('span');
  tagEl.className = 'dtt-mock-tag';
  tagEl.textContent = preview.subLabel || preview.kind;
  pills.appendChild(tagEl);
  if (preview.datasetLabel) {
    const dsEl = document.createElement('span');
    dsEl.className = 'dtt-mock-ds';
    dsEl.textContent = preview.datasetLabel;
    pills.appendChild(dsEl);
  }

  head.append(left, pills);

  const body = document.createElement('div');
  body.className = 'dtt-mock-body';

  if (preview.kind === 'grid') {
    const table = document.createElement('div');
    table.className = 'dtt-mock-table';
    const sampleRows = [
      ['Month', 'Region', 'Value'],
      ['Jan', 'North', '42,000'],
      ['Feb', 'South', '38,500'],
      ['Mar', 'East', '29,400'],
    ];
    sampleRows.forEach((cols, idx) => {
      const trow = document.createElement('div');
      trow.className = idx === 0 ? 'dtt-mock-trow is-head' : 'dtt-mock-trow';
      for (const cellText of cols) {
        const cell = document.createElement('span');
        cell.textContent = cellText;
        trow.appendChild(cell);
      }
      table.appendChild(trow);
    });
    body.appendChild(table);
  } else if (preview.kind === 'column') {
    const kpi = document.createElement('div');
    kpi.className = 'dtt-mock-kpi';
    const lbl = document.createElement('span');
    lbl.className = 'dtt-mock-axis-lbl';
    lbl.textContent = '12-Col Responsive Slot';
    kpi.appendChild(lbl);
    body.appendChild(kpi);
  } else if (preview.variant === 'pie' || preview.variant === 'donut') {
    const wrap = document.createElement('div');
    wrap.className = 'dtt-mock-pie-wrap';
    wrap.appendChild(createPieSvg());

    const legend = document.createElement('div');
    legend.className = 'dtt-mock-legend';
    for (const [name, color] of [
      ['North (42%)', 'var(--chart-1, var(--accent))'],
      ['South (31%)', 'var(--chart-2, #10b981)'],
      ['East (27%)', 'var(--chart-3, #f59e0b)'],
    ]) {
      const item = document.createElement('div');
      item.className = 'dtt-mock-legend-item';
      const dot = document.createElement('span');
      dot.className = 'dtt-mock-dot';
      dot.style.background = color;
      const text = document.createElement('span');
      text.textContent = name;
      item.append(dot, text);
      legend.appendChild(item);
    }
    wrap.appendChild(legend);
    body.appendChild(wrap);
  } else if (preview.variant === 'kpi') {
    const kpi = document.createElement('div');
    kpi.className = 'dtt-mock-kpi';
    const leftKpi = document.createElement('div');
    const val = document.createElement('div');
    val.className = 'dtt-mock-kpi-val';
    val.textContent = '$142.8K';
    const delta = document.createElement('span');
    delta.className = 'dtt-mock-kpi-delta';
    delta.textContent = '+14.2%';
    leftKpi.append(val, delta);
    kpi.append(leftKpi, createLineSparkSvg());
    body.appendChild(kpi);
  } else if (preview.variant === 'line' || preview.variant === 'area') {
    body.classList.add('has-gridlines');
    body.appendChild(createLineSparkSvg());
  } else {
    body.classList.add('has-gridlines');
    const bars = document.createElement('div');
    bars.className = 'dtt-mock-bars';
    const cols = [
      { h: '48%', lbl: 'Q1', cls: '' },
      { h: '76%', lbl: 'Q2', cls: 'c2' },
      { h: '60%', lbl: 'Q3', cls: 'c3' },
      { h: '92%', lbl: 'Q4', cls: 'c4' },
    ];
    for (const col of cols) {
      const wrap = document.createElement('div');
      wrap.className = 'dtt-mock-bar-wrap';
      const bar = document.createElement('div');
      bar.className = col.cls ? `dtt-mock-bar ${col.cls}` : 'dtt-mock-bar';
      bar.style.height = col.h;
      const axis = document.createElement('span');
      axis.className = 'dtt-mock-axis-lbl';
      axis.textContent = col.lbl;
      wrap.append(bar, axis);
      bars.appendChild(wrap);
    }
    body.appendChild(bars);
  }

  card.append(head, body);
  return card;
}

class DttDndOverlayManager {
  private activeTargetEl: HTMLElement | null = null;
  private inlinePreviewEl: HTMLDivElement | null = null;
  private statusEl: HTMLDivElement | null = null;
  private statusBadgeEl: HTMLSpanElement | null = null;
  private pulseEl: HTMLDivElement | null = null;
  private pulseTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMockSignature = '';

  ensureStyles(): void {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ELEMENT_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ELEMENT_ID;
    style.textContent = DTT_DND_STYLES;
    document.head.appendChild(style);
  }

  setInZonePreview(targetEl: HTMLElement | null, preview: DttDropLocationPreview | null): void {
    if (typeof document === 'undefined') return;
    if (!targetEl || !preview) {
      this.clearInZonePreview();
      return;
    }

    this.ensureStyles();
    if (this.activeTargetEl !== targetEl) {
      this.clearInZonePreview();
      this.activeTargetEl = targetEl;
      this.activeTargetEl.classList.add(HAS_PREVIEW_CLASS);
    }

    const sig = `${preview.kind}|${preview.variant}|${preview.title}|${preview.subLabel}|${preview.label}|${preview.invalid}`;
    if (!this.inlinePreviewEl) {
      const wrap = document.createElement('div');
      wrap.className = INZONE_PREVIEW_CLASS;
      wrap.setAttribute('aria-hidden', 'true');
      this.inlinePreviewEl = wrap;
    }

    this.inlinePreviewEl.classList.toggle('is-invalid', preview.invalid);
    const isTabBar = targetEl.classList.contains('tabs-bar');
    const isWidgetBody = targetEl.classList.contains('widget-body');
    this.inlinePreviewEl.classList.toggle('is-tab-inline', isTabBar);
    this.inlinePreviewEl.classList.toggle('is-widget-inline', isWidgetBody);

    if (sig !== this.lastMockSignature || !this.inlinePreviewEl.isConnected) {
      this.lastMockSignature = sig;
      const children: HTMLElement[] = [];

      if (!isTabBar) {
        const caption = document.createElement('div');
        caption.className = 'dtt-preview-caption';
        caption.textContent = preview.invalid ? preview.label : `Drop Preview \u2022 ${preview.label}`;
        children.push(caption);
      }

      children.push(buildElementPreviewMock(preview));
      this.inlinePreviewEl.replaceChildren(...children);

      if (isWidgetBody) {
        targetEl.prepend(this.inlinePreviewEl);
      } else if (isTabBar) {
        const addTab = targetEl.querySelector('.add-tab');
        if (addTab) {
          targetEl.insertBefore(this.inlinePreviewEl, addTab);
        } else {
          targetEl.appendChild(this.inlinePreviewEl);
        }
      } else {
        targetEl.appendChild(this.inlinePreviewEl);
      }
    }
  }

  clearInZonePreview(): void {
    this.inlinePreviewEl?.remove();
    this.inlinePreviewEl = null;
    this.activeTargetEl?.classList.remove(HAS_PREVIEW_CLASS);
    this.activeTargetEl = null;
    this.lastMockSignature = '';
  }

  setStatusPill(badgeText: string | null): void {
    if (typeof document === 'undefined') return;
    if (!badgeText) {
      this.statusEl?.remove();
      this.statusEl = null;
      this.statusBadgeEl = null;
      return;
    }

    this.ensureStyles();
    if (!this.statusEl) {
      const pill = document.createElement('div');
      pill.className = 'dtt-drag-status-pill';
      pill.setAttribute('aria-live', 'polite');

      const badge = document.createElement('span');
      badge.className = 'status-badge';
      const msg = document.createElement('span');
      msg.textContent = 'Drop onto a highlighted zone';
      const kbd = document.createElement('kbd');
      kbd.textContent = 'Esc';

      pill.append(badge, msg, kbd);
      document.body.appendChild(pill);
      this.statusEl = pill;
      this.statusBadgeEl = badge;
    }

    if (this.statusBadgeEl) this.statusBadgeEl.textContent = badgeText;
  }

  triggerPulse(pulse: DttDropPulse): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    this.ensureStyles();
    if (this.pulseTimer) clearTimeout(this.pulseTimer);
    this.pulseEl?.remove();

    const el = document.createElement('div');
    el.className = 'dtt-drop-confirm-pulse';
    if (pulse.invalid) el.classList.add('is-invalid');
    el.setAttribute('aria-hidden', 'true');
    el.style.top = `${pulse.top}px`;
    el.style.left = `${pulse.left}px`;
    el.style.width = `${pulse.width}px`;
    el.style.height = `${pulse.height}px`;
    document.body.appendChild(el);
    this.pulseEl = el;

    this.pulseTimer = window.setTimeout(() => {
      this.pulseEl?.remove();
      this.pulseEl = null;
      this.pulseTimer = null;
    }, 360);
  }

  destroy(): void {
    if (this.pulseTimer && typeof window !== 'undefined') {
      window.clearTimeout(this.pulseTimer);
      this.pulseTimer = null;
    }
    this.clearInZonePreview();
    this.statusEl?.remove();
    this.pulseEl?.remove();
    this.statusEl = null;
    this.statusBadgeEl = null;
    this.pulseEl = null;
  }
}

@Injectable({ providedIn: 'root' })
export class DttDndService<T = unknown> {
  private readonly destroyRef = inject(DestroyRef);
  private readonly overlay = new DttDndOverlayManager();

  private readonly _dragPayload = signal<T | null>(null);
  private readonly _hoverPreviewPayload = signal<T | null>(null);
  private readonly _dropPreview = signal<DttDropLocationPreview | null>(null);

  readonly draggingPayload = computed(() => this._dragPayload() ?? this._hoverPreviewPayload());
  readonly dropPreview = this._dropPreview.asReadonly();

  private readonly dropZones = new Map<HTMLElement, DttDropZoneHandle<T>>();
  private activeHoverZone: DttDropZoneHandle<T> | null = null;
  private dragSourceElement: HTMLElement | null = null;
  private autoScrollFrame: number | null = null;
  private hoverPreviewFrame: number | null = null;
  private lastClientX = 0;
  private lastClientY = 0;

  constructor() {
    this.overlay.ensureStyles();
    this.destroyRef.onDestroy(() => {
      this.stopAutoScroll();
      this.cancelHoverPreviewFrame();
      this.overlay.destroy();
    });
  }

  registerDropZone(handle: DttDropZoneHandle<T>): void {
    this.overlay.ensureStyles();
    this.dropZones.set(handle.element, handle);
  }

  unregisterDropZone(element: HTMLElement): void {
    const existing = this.dropZones.get(element);
    if (existing && this.activeHoverZone === existing) {
      existing.setHovered(false);
      this.activeHoverZone = null;
      this._dropPreview.set(null);
      this.overlay.clearInZonePreview();
    }
    this.dropZones.delete(element);
  }

  startDrag(payload: T, sourceElement?: HTMLElement | null): void {
    this.overlay.ensureStyles();
    this.clearHoverPreview();
    this.clearHover();
    this.dragSourceElement = sourceElement ?? null;
    this._dragPayload.set(payload);
    this.overlay.setStatusPill(resolvePayloadPreviewMeta(payload, sourceElement).badge);
    if (typeof document !== 'undefined') {
      document.body.classList.add('dtt-dragging');
    }
  }

  startHoverPreview(payload: T, targetKey: string): void {
    if (this._dragPayload() !== null) return;
    this.overlay.ensureStyles();
    this.cancelHoverPreviewFrame();
    this.clearHover();
    this._hoverPreviewPayload.set(payload);

    if (typeof window === 'undefined') return;
    this.hoverPreviewFrame = window.requestAnimationFrame(() => {
      this.hoverPreviewFrame = null;
      if (this._dragPayload() !== null || this._hoverPreviewPayload() !== payload) return;

      const match = this.findZoneByKey(targetKey, payload);
      if (!match) return;

      match.element.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      this.activateMatch(match, payload);
    });
  }

  clearHoverPreview(): void {
    this.cancelHoverPreviewFrame();
    if (this._hoverPreviewPayload() !== null) {
      this._hoverPreviewPayload.set(null);
      if (this._dragPayload() === null) {
        this.clearHover();
      }
    }
  }

  updateDragPosition(clientX: number, clientY: number): DttDropZoneHandle<T> | null {
    this.lastClientX = clientX;
    this.lastClientY = clientY;
    const payload = this._dragPayload();
    if (payload === null) {
      this.clearHover();
      this.stopAutoScroll();
      return null;
    }

    const match = this.syncHoverTarget(clientX, clientY, payload);
    this.scheduleAutoScroll();
    return match;
  }

  completeDrop(clientX: number, clientY: number): boolean {
    const payload = this._dragPayload();
    if (payload === null) {
      this.endDrag();
      return false;
    }

    const target = this.findTargetZone(clientX, clientY, payload);
    const pulseRect = target ? target.element.getBoundingClientRect() : null;
    const pulseInvalid = target?.isInvalid?.() ?? false;

    this.endDrag();
    if (!target) return false;

    if (pulseRect && pulseRect.width > 0 && pulseRect.height > 0) {
      this.overlay.triggerPulse({
        top: pulseRect.top,
        left: pulseRect.left,
        width: pulseRect.width,
        height: pulseRect.height,
        invalid: pulseInvalid,
      });
    }

    target.emitDrop(payload);
    return true;
  }

  endDrag(): void {
    this.stopAutoScroll();
    this.cancelHoverPreviewFrame();
    this.clearHover();
    this.dragSourceElement = null;
    this._dragPayload.set(null);
    this._hoverPreviewPayload.set(null);
    this.overlay.setStatusPill(null);
    if (typeof document !== 'undefined') {
      document.body.classList.remove('dtt-dragging');
    }
  }

  private cancelHoverPreviewFrame(): void {
    if (this.hoverPreviewFrame !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.hoverPreviewFrame);
      this.hoverPreviewFrame = null;
    }
  }

  private syncHoverTarget(
    clientX: number,
    clientY: number,
    payload: T
  ): DttDropZoneHandle<T> | null {
    const match = this.findTargetZone(clientX, clientY, payload);
    this.activateMatch(match, payload);
    return match;
  }

  private activateMatch(match: DttDropZoneHandle<T> | null, payload: T): void {
    if (this.activeHoverZone !== match) {
      this.activeHoverZone?.setHovered(false);
      this.activeHoverZone = match;
      this.activeHoverZone?.setHovered(true);
    }

    if (match) {
      const rect = match.element.getBoundingClientRect();
      const meta = resolvePayloadPreviewMeta(payload, this.dragSourceElement);
      const preview: DttDropLocationPreview = {
        top: rect.top,
        left: rect.left,
        width: Math.max(rect.width, 24),
        height: Math.max(rect.height, 24),
        label: resolveZoneLabel(match as DttDropZoneHandle<unknown>),
        badge: meta.badge,
        title: meta.title,
        subLabel: meta.subLabel,
        datasetLabel: meta.datasetLabel,
        kind: meta.kind,
        variant: meta.variant,
        invalid: match.isInvalid?.() ?? false,
      };
      this._dropPreview.set(preview);
      this.overlay.setInZonePreview(match.element, preview);
    } else {
      this._dropPreview.set(null);
      this.overlay.clearInZonePreview();
    }
  }

  private findZoneByKey(targetKey: string, payload: T): DttDropZoneHandle<T> | null {
    for (const [el, zone] of this.dropZones) {
      if (!el.isConnected) continue;
      if (zone.getKey?.() === targetKey && zone.canAccept(payload)) {
        return zone;
      }
    }
    return null;
  }

  private scheduleAutoScroll(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (this.autoScrollFrame !== null) return;

    const step = () => {
      this.autoScrollFrame = null;
      const payload = this._dragPayload();
      if (payload === null) return;

      const scroller = this.findScrollableAt(this.lastClientX, this.lastClientY);
      if (!scroller) return;

      const rect = scroller.getBoundingClientRect();
      const threshold = 52;
      let dy = 0;
      if (this.lastClientY < rect.top + threshold && scroller.scrollTop > 0) {
        const ratio = Math.max(0.15, (rect.top + threshold - this.lastClientY) / threshold);
        dy = -Math.ceil(ratio * 10);
      } else if (
        this.lastClientY > rect.bottom - threshold &&
        scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight
      ) {
        const ratio = Math.max(0.15, (this.lastClientY - (rect.bottom - threshold)) / threshold);
        dy = Math.ceil(ratio * 10);
      }

      if (dy !== 0) {
        scroller.scrollTop += dy;
        this.syncHoverTarget(this.lastClientX, this.lastClientY, payload);
        this.autoScrollFrame = window.requestAnimationFrame(step);
      }
    };

    this.autoScrollFrame = window.requestAnimationFrame(step);
  }

  private stopAutoScroll(): void {
    if (this.autoScrollFrame !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.autoScrollFrame);
      this.autoScrollFrame = null;
    }
  }

  private findScrollableAt(clientX: number, clientY: number): HTMLElement | null {
    if (typeof document === 'undefined' || typeof document.elementsFromPoint !== 'function') {
      return null;
    }
    const stack = document.elementsFromPoint(clientX, clientY);
    for (const el of stack) {
      if (!(el instanceof HTMLElement)) continue;
      if (el.closest(`.cdk-drag-preview, .${INZONE_PREVIEW_CLASS}`)) continue;
      if (el.scrollHeight <= el.clientHeight + 2) continue;
      const overflowY = window.getComputedStyle(el).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        return el;
      }
    }
    return null;
  }

  private clearHover(): void {
    if (this.activeHoverZone) {
      this.activeHoverZone.setHovered(false);
      this.activeHoverZone = null;
    }
    this._dropPreview.set(null);
    this.overlay.clearInZonePreview();
  }

  private findTargetZone(
    clientX: number,
    clientY: number,
    payload: T
  ): DttDropZoneHandle<T> | null {
    if (typeof document !== 'undefined' && typeof document.elementsFromPoint === 'function') {
      const stack = document.elementsFromPoint(clientX, clientY);
      for (const el of stack) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.closest(`.cdk-drag-preview, .cdk-drag-placeholder, .${INZONE_PREVIEW_CLASS}`)) {
          continue;
        }
        const zone = this.dropZones.get(el);
        if (zone && zone.canAccept(payload)) {
          return zone;
        }
      }
    }

    const hits: { zone: DttDropZoneHandle<T>; area: number }[] = [];
    for (const [el, zone] of this.dropZones) {
      if (!el.isConnected || !zone.canAccept(payload)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        hits.push({ zone, area: rect.width * rect.height });
      }
    }
    if (!hits.length) return null;

    hits.sort((a, b) => {
      if (a.zone.element.contains(b.zone.element)) return 1;
      if (b.zone.element.contains(a.zone.element)) return -1;
      return a.area - b.area;
    });
    return hits[0].zone;
  }
}
