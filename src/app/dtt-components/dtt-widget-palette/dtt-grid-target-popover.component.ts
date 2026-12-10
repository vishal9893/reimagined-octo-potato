import { Component, OnDestroy, computed, inject, input, output } from '@angular/core';
import { DttDndService } from '../../dtt-directive/dtt-index';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import {
  DragPayload,
  DttFieldItem,
  LayoutProps,
  ScopedChipOptions,
  clampColumnSpan,
  resolveFieldDefaultFilterValue,
} from '../../dtt-store/dtt.model';

export type PlacementTargetItem =
  | { kind: 'node'; nodeType: 'chart' | 'grid'; label: string; layoutProps: LayoutProps }
  | {
      kind: 'filter';
      label: string;
      filterKey: string;
      filterValue: string;
      options?: ScopedChipOptions;
    }
  | {
      kind: 'field';
      label: string;
      field: DttFieldItem;
      defaultValue?: string;
    };

@Component({
  selector: 'dtt-grid-target-popover',
  standalone: true,
  templateUrl: './dtt-grid-target-popover.component.html',
  styleUrl: './dtt-grid-target-popover.component.scss',
})
export class DttGridTargetPopoverComponent implements OnDestroy {
  readonly store = inject(DttDashboardStore);
  readonly dnd = inject(DttDndService<DragPayload>);

  readonly item = input.required<PlacementTargetItem>();
  readonly topPx = input.required<number>();
  readonly leftPx = input.required<number>();

  readonly mouseEntered = output<void>();
  readonly mouseLeft = output<void>();
  readonly completed = output<void>();

  readonly activeSectionTitle = computed(() => {
    const activeId = this.store.activeSectionId();
    return this.store.tabs().find((t) => t.id === activeId)?.title ?? 'Active Section';
  });

  readonly gridPreviewRows = computed(() =>
    this.store.activeRowIds().map((rowId, rIdx) => {
      const row = this.store.selectNode(rowId)();
      const cols = (row?.childIds ?? []).map((colId, cIdx) => {
        const col = this.store.selectNode(colId)();
        const widgets = (col?.childIds ?? []).map((wId) => {
          const w = this.store.selectNode(wId)();
          return {
            id: wId,
            type: w?.type ?? 'chart',
            label: String(w?.layoutProps?.label ?? wId),
          };
        });
        return {
          id: colId,
          index: cIdx + 1,
          span: clampColumnSpan(col?.layoutProps?.columnWidth),
          widgets,
        };
      });
      return { id: rowId, index: rIdx + 1, cols };
    })
  );

  ngOnDestroy(): void {
    this.clearPreview();
  }

  private toPreviewPayload(): DragPayload {
    const current = this.item();
    if (current.kind === 'node') {
      return {
        source: 'palette-node',
        type: current.nodeType,
        name: current.nodeType,
        layoutProps: { ...current.layoutProps },
      };
    }
    if (current.kind === 'field') {
      return {
        source: 'palette-field',
        field: current.field,
        defaultValue: current.defaultValue,
        data: current.field.data,
      };
    }
    return {
      source: 'palette-filter',
      filterKey: current.filterKey,
      filterValue: current.filterValue,
      fieldType: current.options?.fieldType,
      datasetId: current.options?.datasetId,
      data: current.options?.data,
    };
  }

  previewTarget(targetKey: string): void {
    this.dnd.startHoverPreview(this.toPreviewPayload(), targetKey);
  }

  clearPreview(): void {
    this.dnd.clearHoverPreview();
  }

  addNodeToColumn(colId: string, index?: number) {
    const current = this.item();
    if (current.kind !== 'node') return;
    this.clearPreview();
    this.store.addNode(colId, current.nodeType, { ...current.layoutProps }, index);
    this.completed.emit();
  }

  addNodeAsNewColumnAt(rowId: string, colIndex: number) {
    const current = this.item();
    if (current.kind !== 'node') return;
    this.clearPreview();
    this.store.dropWidgetAnywhere(
      { kind: 'palette', type: current.nodeType, layoutProps: { ...current.layoutProps } },
      rowId,
      colIndex
    );
    this.completed.emit();
  }

  addNodeAsNewRowAt(rowIndex: number) {
    const current = this.item();
    if (current.kind !== 'node') return;
    this.clearPreview();
    this.store.dropWidgetAnywhere(
      { kind: 'palette', type: current.nodeType, layoutProps: { ...current.layoutProps } },
      null,
      rowIndex
    );
    this.completed.emit();
  }

  hasFieldInWidget(widgetId: string): boolean {
    const current = this.item();
    if (current.kind !== 'field') return true;
    return current.field.widgetIds?.includes(widgetId) ?? true;
  }

  applyFilter(level: 'dashboard' | 'section' | 'widget', widgetId?: string) {
    const current = this.item();
    this.clearPreview();
    if (current.kind === 'filter') {
      const ok = this.store.addScopedFilterChip(
        level,
        current.filterKey,
        current.filterValue,
        widgetId,
        current.options
      );
      if (ok) this.completed.emit();
      return;
    }
    if (current.kind === 'field') {
      const f = current.field;
      const val = current.defaultValue ?? resolveFieldDefaultFilterValue(f);
      const ok = this.store.addScopedFilterChip(level, f.name, val, widgetId, {
        fieldType: f.type,
        datasetId: f.datasetId,
        data: { ...(f.data ?? {}), fromField: f.name, sampleValues: f.sampleValues },
      });
      if (ok) this.completed.emit();
    }
  }
}
