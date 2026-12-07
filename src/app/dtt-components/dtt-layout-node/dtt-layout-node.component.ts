import { Component, effect, inject, input, output, signal } from '@angular/core';
import { exportRowsToCsv, exportWidgetAsPng } from '../../dtt-core/dtt-utils/dtt-csv-export.util';
import {
  DttDndService,
  DttDraggableDirective,
  DttDropZoneDirective,
  DttHeightResizeDirective,
  DttWidthResizeDirective,
} from '../../dtt-directive/dtt-index';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import {
  DEFAULT_COLUMN_SPAN,
  DTT_COLOR_PALETTES,
  DTT_WIDGET_VARIANTS,
  DragPayload,
  NodeType,
  getEditableHeaderProps,
  toWidgetHeightPx,
} from '../../dtt-store/dtt.model';
import { DttWidgetRendererComponent } from '../dtt-widget-renderer/dtt-widget-renderer.component';

const GRID_COLUMNS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

@Component({
  selector: 'dtt-layout-node',
  standalone: true,
  imports: [
    DttWidgetRendererComponent,
    DttDraggableDirective,
    DttDropZoneDirective,
    DttWidthResizeDirective,
    DttHeightResizeDirective,
  ],
  templateUrl: './dtt-layout-node.component.html',
  styleUrl: './dtt-layout-node.component.scss',
})
export class LayoutNodeComponent {
  readonly store = inject(DttDashboardStore);
  readonly dnd = inject(DttDndService<DragPayload>);
  readonly nodeId = input.required<string>();
  readonly previewSpan = input<number | null>(null);
  readonly resizeStateChange = output<{ active: boolean; colId: string; span: number }>();

  readonly gridColumns = GRID_COLUMNS;
  readonly palettes = DTT_COLOR_PALETTES;
  readonly variants = DTT_WIDGET_VARIANTS;
  readonly isRowResizing = signal(false);
  readonly resizingColId = signal<string | null>(null);
  readonly previewColSpan = signal<number>(6);
  readonly isResizingHeight = signal(false);
  readonly previewHeightPx = signal<number | null>(null);

  readonly node = () => this.store.selectNode(this.nodeId())();

  constructor() {
    effect((onCleanup) => {
      const n = this.node();
      const sec = n && this.isWidget(n.type) ? Number(n.layoutProps?.refreshIntervalSec ?? 0) : 0;
      if (sec > 0 && n && typeof window !== 'undefined') {
        const dsId = typeof n.layoutProps?.datasetId === 'string' ? n.layoutProps.datasetId : undefined;
        const timer = setInterval(() => this.store.refreshWidgetData(n.id, dsId), sec * 1000);
        onCleanup(() => clearInterval(timer));
      }
    });
  }

  isWidget(type: NodeType): boolean {
    return type === 'chart' || type === 'grid';
  }

  readonly acceptRowItem = (p: DragPayload) =>
    p.source !== 'palette-filter' && (p.type === 'column' || p.type === 'chart' || p.type === 'grid');

  readonly acceptFilterOnly = (p: DragPayload) => p.source === 'palette-filter';

  widgetChips(widgetId: string) {
    return this.store.widgetFilterChips()[widgetId] ?? [];
  }

  isDraggingFilter(): boolean {
    return this.dnd.draggingPayload()?.source === 'palette-filter';
  }

  onWidgetFilterDrop(payload: DragPayload, widgetId: string) {
    if (payload.source === 'palette-filter') {
      this.store.addScopedFilterChip('widget', payload.filterKey, payload.filterValue, widgetId);
    }
  }

  readonly acceptWidgetOnly = (p: DragPayload) =>
    p.source !== 'palette-filter' && (p.type === 'chart' || p.type === 'grid');

  toNodePayload(nodeId: string, type: NodeType): DragPayload {
    return { source: 'canvas', nodeId, type };
  }

  isFirstRow(rowId: string): boolean {
    return this.store.activeRowIds()[0] === rowId;
  }

  isLastRow(rowId: string): boolean {
    const ids = this.store.activeRowIds();
    return ids[ids.length - 1] === rowId;
  }

  showRowDropSuggestion(): boolean {
    const p = this.dnd.draggingPayload();
    return !!p && this.acceptRowItem(p);
  }

  showColumnDropSuggestion(): boolean {
    const p = this.dnd.draggingPayload();
    return !!p && this.acceptWidgetOnly(p);
  }

  onColDrop(payload: DragPayload, colId: string) {
    if (payload.source === 'palette-node' && (payload.type === 'chart' || payload.type === 'grid')) {
      this.store.addNode(colId, payload.type, { ...payload.layoutProps });
    } else if (payload.source === 'canvas') {
      this.store.moveNode(payload.nodeId, colId);
    }
  }

  onRowDrop(payload: DragPayload, rowId: string, index: number) {
    if (payload.source === 'palette-filter') return;
    if (payload.type === 'chart' || payload.type === 'grid') {
      if (payload.source === 'palette-node') {
        this.store.dropWidgetAnywhere(
          { kind: 'palette', type: payload.type, layoutProps: payload.layoutProps },
          rowId,
          index
        );
      } else {
        this.store.dropWidgetAnywhere({ kind: 'canvas', nodeId: payload.nodeId }, rowId, index);
      }
      return;
    }
    if (payload.type === 'column') {
      if (payload.source === 'palette-node') {
        this.store.addNode(rowId, 'column', { ...payload.layoutProps }, index);
      } else {
        this.store.moveNode(payload.nodeId, rowId, index);
      }
    }
  }

  toPx(widgetHeight?: number): number {
    return toWidgetHeightPx(widgetHeight);
  }

  onHeightPreview(evt: { active: boolean; heightPx: number }) {
    this.isResizingHeight.set(evt.active);
    this.previewHeightPx.set(evt.active ? evt.heightPx : null);
  }

  onHeightCommit(widgetId: string, heightPx: number) {
    this.store.updateLayoutProp(widgetId, 'widgetHeight', Math.round(heightPx));
  }

  activePreviewSpan(savedSpan?: number): number {
    return this.previewSpan() ?? Number(savedSpan ?? DEFAULT_COLUMN_SPAN);
  }

  activeHeightPx(widgetHeight?: number): number | null {
    const preview = this.previewHeightPx();
    if (preview !== null) return preview;
    return widgetHeight ? this.toPx(widgetHeight) : null;
  }

  getColSpan(colId: string, savedSpan?: number): number {
    if (this.isRowResizing() && this.resizingColId() === colId) {
      return this.previewColSpan();
    }
    return Number(savedSpan ?? DEFAULT_COLUMN_SPAN);
  }

  onChildResizeState(evt: { active: boolean; colId: string; span: number }) {
    this.isRowResizing.set(evt.active);
    this.resizingColId.set(evt.active ? evt.colId : null);
    this.previewColSpan.set(evt.span);
  }

  headerActionProps(nodeType: NodeType) {
    return getEditableHeaderProps(nodeType).filter((d) => d.key !== 'label');
  }

  onPropChange(id: string, key: string, event: Event, editorType = 'text') {
    const raw = (event.target as HTMLInputElement | HTMLSelectElement).value;
    const value = editorType === 'number' ? Number(raw) : raw;
    this.store.updateLayoutProp(id, key, value);
  }

  datasetLabel(datasetId?: unknown): string {
    const ds = this.store.datasetStore.getDatasetById(
      typeof datasetId === 'string' ? datasetId : undefined
    );
    return ds.label ?? ds.name;
  }

  exportWidgetCsv(widgetId: string, datasetId?: unknown, title?: unknown) {
    const { dataset, rows } = this.store.getDatasetRowsForWidget(
      typeof datasetId === 'string' ? datasetId : undefined,
      widgetId
    );
    exportRowsToCsv(
      rows,
      dataset.columns.map((c) => c.name),
      String(title || dataset.name)
    );
  }

  exportWidgetPng(event: Event, widgetId: string, title?: unknown) {
    const card = (event.currentTarget as HTMLElement | null)?.closest('.node') as HTMLElement | null;
    exportWidgetAsPng(card, String(title || widgetId), String(title || 'Chart'));
  }
}
