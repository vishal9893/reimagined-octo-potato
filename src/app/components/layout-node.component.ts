import { Component, inject, input, output, signal } from '@angular/core';
import {
  BiDndService,
  BiDraggableDirective,
  BiDropZoneDirective,
  BiHeightResizeDirective,
  BiWidthResizeDirective,
} from '../dnd';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import { DragPayload, NodeType } from '../store/bi.model';
import { BiWidgetRendererComponent } from './bi-widget-renderer.component';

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
  template: `
    @if (node(); as n) {
      <div
        class="node"
        [class]="'node node-' + n.type"
        [class.editing]="store.isEditMode()"
        [class.fixed-height]="isWidget(n.type) && !!activeHeightPx(n.layoutProps.widgetHeight)"
        [biDraggable]="toNodePayload(n.id, n.type)"
        [biDragDisabled]="!store.isEditMode() || n.type === 'column' || isResizingHeight() || isRowResizing()"
        biDragHandleSelector=".drag-handle"
        [style.height.px]="isWidget(n.type) ? activeHeightPx(n.layoutProps.widgetHeight) : null"
      >
        @if (store.isEditMode() || isWidget(n.type)) {
          <div class="node-header">
            <div class="node-title">
              @if (store.isEditMode()) {
                @if (n.type !== 'column') {
                  <span class="drag-handle" title="Drag to move">&#x283F;</span>
                }
                <span class="type-pill">{{ n.name }}</span>
                <input
                  class="label-input"
                  [value]="n.layoutProps.label ?? n.id"
                  placeholder="Title..."
                  (change)="onLabelChange(n.id, $event)"
                />
              } @else {
                <span class="chart-title">{{ n.layoutProps.label ?? n.id }}</span>
              }
            </div>

            @if (store.isEditMode()) {
              <div class="node-actions">
                @if (n.type === 'row') {
                  <button
                    class="mini-btn"
                    title="Move row up"
                    [disabled]="isFirstRow(n.id)"
                    (click)="store.moveRowByOffset(n.id, -1)"
                  >
                    &uarr;
                  </button>
                  <button
                    class="mini-btn"
                    title="Move row down"
                    [disabled]="isLastRow(n.id)"
                    (click)="store.moveRowByOffset(n.id, 1)"
                  >
                    &darr;
                  </button>
                  <button class="mini-btn" (click)="store.addNode(n.id, 'column', { columnWidth: 4 })">
                    + Col
                  </button>
                }
                @if (n.type === 'column') {
                  <span class="span-badge">{{ activePreviewSpan(n.layoutProps.columnWidth) }}/12</span>
                }
                @if (isWidget(n.type) && activeHeightPx(n.layoutProps.widgetHeight)) {
                  <span class="height-badge">{{ activeHeightPx(n.layoutProps.widgetHeight) }}px</span>
                }
                <button class="mini-btn danger" (click)="store.deleteNode(n.id)">&times;</button>
              </div>
            }
          </div>
        }

        @if (isWidget(n.type)) {
          <div
            class="widget-body"
            [class.filter-drop-ready]="isDraggingFilter()"
            biDropZone
            [biDropAccept]="acceptFilterOnly"
            (biDropped)="onWidgetFilterDrop($event, n.id)"
          >
            @if (isDraggingFilter()) {
              <div class="widget-filter-hint">+ Drop Filter on Widget</div>
            }
            @if (widgetChips(n.id).length > 0) {
              <div class="inline-chips">
                @for (chip of widgetChips(n.id); track chip.id) {
                  <button
                    class="inline-chip wid"
                    title="Remove widget filter"
                    (click)="store.removeScopedFilterChip('widget', chip.id, n.id)"
                  >
                    {{ chip.label }} &times;
                  </button>
                }
              </div>
            }
            <app-bi-widget-renderer
              [widgetId]="n.id"
              [variant]="$any(n.layoutProps.variant ?? (n.type === 'grid' ? 'data-table' : 'bar-chart'))"
              [metric]="$any(n.layoutProps.metric ?? 'revenue')"
              [dimension]="$any(n.layoutProps.dimension ?? 'region')"
            />
          </div>

          @if (store.isEditMode()) {
            <div
              class="height-resize-handle"
              title="Drag to resize widget height"
              [biHeightResize]="toPx(n.layoutProps.widgetHeight)"
              (biHeightPreview)="onHeightPreview($event)"
              (biHeightCommit)="onHeightCommit(n.id, $event)"
            >
              <span class="h-grip"></span>
            </div>
          }
        } @else if (n.type === 'row') {
          <div class="row-wrapper">
            @if (isRowResizing()) {
              <div class="grid-overlay" aria-hidden="true">
                @for (col of gridColumns; track col) {
                  <div class="grid-guide">{{ col }}</div>
                }
              </div>
            }

            <div class="row-grid-12">
              @for (childId of n.childIds; track childId; let i = $index; let last = $last) {
                @if (store.selectNode(childId)(); as childNode) {
                  <div
                    class="grid-cell"
                    [style.grid-column]="'span ' + getColSpan(childId, childNode.layoutProps.columnWidth)"
                  >
                    @if (showRowDropSuggestion()) {
                      <div
                        class="col-insert-slot"
                        title="Drop here to insert column before"
                        biDropZone
                        [biDropAccept]="acceptRowItem"
                        (biDropped)="onRowDrop($event, n.id, i)"
                      >
                        +
                      </div>
                    }

                    <app-layout-node
                      [nodeId]="childId"
                      [previewSpan]="resizingColId() === childId ? previewColSpan() : null"
                      (resizeStateChange)="onChildResizeState($event)"
                    />

                    @if (last && showRowDropSuggestion()) {
                      <div
                        class="col-insert-slot end-slot"
                        title="Drop here to add column at end"
                        biDropZone
                        [biDropAccept]="acceptRowItem"
                        (biDropped)="onRowDrop($event, n.id, n.childIds.length)"
                      >
                        +
                      </div>
                    }
                  </div>
                }
              } @empty {
                @if (showRowDropSuggestion() || store.isEditMode()) {
                  <div
                    class="drop-suggestion empty-row-slot"
                    biDropZone
                    [biDropAccept]="acceptRowItem"
                    (biDropped)="onRowDrop($event, n.id, 0)"
                  >
                    + Drop Column or Chart/Grid here
                  </div>
                }
              }
            </div>
          </div>
        } @else {
          <div class="col-body">
            <div class="column-stack" [class.editing-drop]="store.isEditMode()">
              @for (childId of n.childIds; track childId) {
                <app-layout-node [nodeId]="childId" />
              }

              @if (showColumnDropSuggestion() || (store.isEditMode() && n.childIds.length === 0)) {
                <div
                  class="drop-suggestion col-suggestion"
                  biDropZone
                  [biDropAccept]="acceptWidgetOnly"
                  (biDropped)="onColDrop($event, n.id)"
                >
                  {{
                    n.childIds.length === 0
                      ? '+ Drop Chart / Grid here'
                      : '+ Drop here to add Chart / Grid below'
                  }}
                </div>
              }
            </div>

            @if (store.isEditMode()) {
              <div
                class="resize-handle"
                title="Drag to resize column width"
                [biWidthResize]="$any(n.layoutProps.columnWidth ?? 6)"
                (biWidthPreview)="resizeStateChange.emit({ active: $event.active, colId: n.id, span: $event.span })"
                (biWidthCommit)="store.updateLayoutProp(n.id, 'columnWidth', $event)"
              >
                <span class="grip"></span>
              </div>
            }
          </div>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-width: 0;
    }
    .node { border-radius: 8px; min-width: 0; }
    .node-row { margin-bottom: 14px; }
    .node-row.editing { border: 1px dashed #94a3b8; padding: 10px; background: #f8fafc; }
    .node-column { position: relative; flex: 1 1 auto; display: flex; flex-direction: column; min-width: 0; overflow: hidden; }
    .node-column.editing { border: 1px dashed #c4b5fd; padding: 8px; background: #faf5ff; }
    .node-chart, .node-grid {
      position: relative;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      padding: 14px;
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow: hidden;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }
    .node-chart.fixed-height, .node-grid.fixed-height { flex: 0 0 auto; }
    .node-chart.editing, .node-grid.editing { border-color: #67e8f9; }
    .widget-body { flex: 1; min-height: 0; overflow: auto; }
    .widget-body.filter-drop-ready { outline: 2px dashed #059669; border-radius: 6px; }
    .widget-body.bi-drop-over { background: #dcfce7; }
    .widget-filter-hint { font-size: 0.72rem; font-weight: 700; color: #059669; text-align: center; padding: 3px; background: #ecfdf5; border-radius: 4px; margin-bottom: 4px; }
    .inline-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
    .inline-chip { border: none; border-radius: 999px; padding: 2px 8px; font-size: 0.7rem; font-weight: 600; cursor: pointer; }
    .inline-chip.wid { background: #dcfce7; color: #166534; }
    .node-header { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 8px; min-height: 28px; flex-wrap: wrap; min-width: 0; }
    .node-title { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1 1 50px; }
    .drag-handle {
      cursor: grab;
      color: #64748b;
      font-size: 1rem;
      line-height: 1;
      padding: 2px 4px;
      border-radius: 4px;
      user-select: none;
    }
    .drag-handle:hover { background: #e2e8f0; color: #0f172a; }
    .drag-handle:active { cursor: grabbing; }
    .chart-title { font-size: 0.9rem; font-weight: 700; color: #0f172a; }
    .type-pill { font-size: 0.68rem; text-transform: uppercase; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: #e2e8f0; }
    .label-input { border: 1px solid #cbd5e1; border-radius: 4px; padding: 3px 6px; font-size: 0.84rem; width: 100%; min-width: 0; flex: 1; }
    .node-actions { display: flex; align-items: center; gap: 4px; }
    .span-badge { font-size: 0.72rem; font-weight: 700; color: #6d28d9; background: #ede9fe; padding: 2px 6px; border-radius: 4px; }
    .height-badge { font-size: 0.72rem; font-weight: 700; color: #0e7490; background: #cffafe; padding: 2px 6px; border-radius: 4px; }
    .mini-btn { font-size: 0.75rem; padding: 2px 7px; border: 1px solid #cbd5e1; border-radius: 4px; background: #fff; cursor: pointer; }
    .mini-btn:disabled { opacity: 0.35; cursor: not-allowed; }
    .mini-btn.danger { color: #b91c1c; border-color: #fecaca; }

    .row-wrapper { position: relative; }
    .grid-overlay {
      position: absolute;
      inset: 0;
      display: grid;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      gap: 12px;
      pointer-events: none;
      z-index: 10;
    }
    .grid-guide {
      background: rgba(32, 167, 201, 0.09);
      border: 1px dashed rgba(32, 167, 201, 0.55);
      border-radius: 4px;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: 4px;
      font-size: 0.7rem;
      font-weight: 700;
      color: #0e7490;
    }
    .row-grid-12 {
      display: grid;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      gap: 12px;
      align-items: start;
      position: relative;
      z-index: 2;
    }
    .grid-cell { position: relative; min-width: 0; display: flex; flex-direction: column; }

    .col-insert-slot {
      position: absolute;
      left: -10px;
      top: 0;
      bottom: 0;
      width: 14px;
      z-index: 15;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(124, 58, 237, 0.14);
      border: 1px dashed #7c3aed;
      border-radius: 6px;
      color: #6d28d9;
      font-weight: 800;
      font-size: 0.85rem;
      transition: all 0.15s ease;
    }
    .col-insert-slot.end-slot { left: auto; right: -10px; }
    .col-insert-slot.bi-drop-over { width: 28px; left: -16px; background: #ddd6fe; border-width: 2px; }
    .col-insert-slot.end-slot.bi-drop-over { left: auto; right: -16px; }

    .col-body { position: relative; display: flex; flex: 1; min-height: 70px; min-width: 0; }
    .column-stack { flex: 1; display: flex; flex-direction: column; gap: 10px; min-height: 70px; min-width: 0; }
    .column-stack > app-layout-node { flex: 0 0 auto; display: flex; flex-direction: column; }
    .column-stack.editing-drop { padding: 6px; border-radius: 6px; background: rgba(255, 255, 255, 0.75); }

    .drop-suggestion {
      border: 2px dashed #38bdf8;
      background: #f0f9ff;
      color: #0369a1;
      border-radius: 8px;
      padding: 14px 10px;
      text-align: center;
      font-size: 0.8rem;
      font-weight: 700;
      transition: all 0.15s ease;
    }
    .drop-suggestion.bi-drop-over { background: #bae6fd; border-color: #0284c7; transform: scale(1.01); }
    .empty-row-slot { grid-column: span 12; border-color: #a78bfa; background: #f5f3ff; color: #6d28d9; }

    .resize-handle {
      width: 10px;
      cursor: ew-resize;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-left: 4px;
      border-radius: 4px;
      touch-action: none;
    }
    .resize-handle:hover { background: rgba(124, 58, 237, 0.15); }
    .grip { width: 3px; height: 28px; border-radius: 2px; background: #a78bfa; }

    .height-resize-handle {
      position: absolute;
      left: 12px;
      right: 12px;
      bottom: 2px;
      height: 10px;
      cursor: ns-resize;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      touch-action: none;
    }
    .height-resize-handle:hover { background: rgba(32, 167, 201, 0.15); }
    .h-grip { width: 32px; height: 3px; border-radius: 2px; background: #67e8f9; }

    @media (max-width: 900px) {
      .row-grid-12 { grid-template-columns: 1fr; }
      .grid-cell { grid-column: span 1 !important; }
    }
  `,
})
export class LayoutNodeComponent {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);
  readonly nodeId = input.required<string>();
  readonly previewSpan = input<number | null>(null);
  readonly resizeStateChange = output<{ active: boolean; colId: string; span: number }>();

  readonly gridColumns = GRID_COLUMNS;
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
    return widgetHeight ? Number(widgetHeight) * HEIGHT_UNIT_PX : 0;
  }

  onHeightPreview(evt: { active: boolean; heightPx: number }) {
    this.isResizingHeight.set(evt.active);
    this.previewHeightPx.set(evt.active ? evt.heightPx : null);
  }

  onHeightCommit(widgetId: string, heightPx: number) {
    const units = Math.max(2, Math.round(heightPx / HEIGHT_UNIT_PX));
    this.store.updateLayoutProp(widgetId, 'widgetHeight', units);
  }

  activePreviewSpan(savedSpan?: number): number {
    return this.previewSpan() ?? Number(savedSpan ?? 6);
  }

  activeHeightPx(widgetHeight?: number): number | null {
    return this.previewHeightPx() ?? (widgetHeight ? Number(widgetHeight) * HEIGHT_UNIT_PX : null);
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
}
