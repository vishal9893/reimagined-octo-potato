import { Component, inject, input, output, signal } from '@angular/core';
import {
  BiDndService,
  BiDraggableDirective,
  BiDropZoneDirective,
  BiHeightResizeDirective,
  BiWidthResizeDirective,
} from '../../dnd';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import { BI_COLOR_PALETTES, BI_WIDGET_VARIANTS, DragPayload, NodeType } from '../../store/bi.model';
import { BiWidgetRendererComponent } from '../bi-widget-renderer/bi-widget-renderer.component';

const GRID_COLUMNS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const HEIGHT_UNIT_PX = 40; // 6 units = 240px

@Component({
  selector: 'app-layout-node',
  standalone: true,
  imports: [
    BiWidgetRendererComponent,
    BiDraggableDirective,
    BiDropZoneDirective,
    BiWidthResizeDirective,
    BiHeightResizeDirective,
  ],
  templateUrl: './layout-node.component.html',
  styleUrl: './layout-node.component.scss',
})
export class LayoutNodeComponent {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);
  readonly nodeId = input.required<string>();
  readonly previewSpan = input<number | null>(null);
  readonly resizeStateChange = output<{ active: boolean; colId: string; span: number }>();

  readonly gridColumns = GRID_COLUMNS;
  readonly palettes = BI_COLOR_PALETTES;
  readonly variants = BI_WIDGET_VARIANTS;
  readonly isRowResizing = signal(false);
  readonly resizingColId = signal<string | null>(null);
  readonly previewColSpan = signal<number>(6);
  readonly isResizingHeight = signal(false);
  readonly previewHeightPx = signal<number | null>(null);

  readonly node = () => this.store.selectNode(this.nodeId())();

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
    if (!widgetHeight) return 0;
    const val = Number(widgetHeight);
    return val > 30 ? val : val * HEIGHT_UNIT_PX;
  }

  onHeightPreview(evt: { active: boolean; heightPx: number }) {
    this.isResizingHeight.set(evt.active);
    this.previewHeightPx.set(evt.active ? evt.heightPx : null);
  }

  onHeightCommit(widgetId: string, heightPx: number) {
    this.store.updateLayoutProp(widgetId, 'widgetHeight', Math.round(heightPx));
  }

  activePreviewSpan(savedSpan?: number): number {
    return this.previewSpan() ?? Number(savedSpan ?? 6);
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
    return Number(savedSpan ?? 6);
  }

  onChildResizeState(evt: { active: boolean; colId: string; span: number }) {
    this.isRowResizing.set(evt.active);
    this.resizingColId.set(evt.active ? evt.colId : null);
    this.previewColSpan.set(evt.span);
  }

  onLabelChange(id: string, event: Event) {
    this.store.updateLayoutProp(id, 'label', (event.target as HTMLInputElement).value);
  }

  onWidgetPaletteChange(id: string, event: Event) {
    const val = (event.target as HTMLSelectElement).value;
    if (!val) {
      this.store.deleteLayoutProp(id, 'colorPalette');
    } else {
      this.store.updateLayoutProp(id, 'colorPalette', val);
    }
  }

  onWidgetVariantChange(id: string, event: Event) {
    const val = (event.target as HTMLSelectElement).value;
    if (val) {
      this.store.updateLayoutProp(id, 'variant', val);
    }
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
    const cols = dataset.columns.map((c) => c.name);
    const header = cols.join(',');
    const lines = rows.map((r) =>
      cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(',')
    );
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${String(title || dataset.name).toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
