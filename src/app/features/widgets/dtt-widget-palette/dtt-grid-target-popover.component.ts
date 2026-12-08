import { Component, computed, inject, input, output } from '@angular/core';
import { DttDashboardStore } from '../../../core/workspace/dtt-dashboard.store';
import { DttFilterState, LayoutProps, clampColumnSpan } from '../../../core/models/dtt.model';

export type PlacementTargetItem =
  | { kind: 'node'; nodeType: 'chart' | 'grid'; label: string; layoutProps: LayoutProps }
  | { kind: 'filter'; label: string; filterKey: keyof DttFilterState; filterValue: string };

@Component({
  selector: 'dtt-grid-target-popover',
  standalone: true,
  templateUrl: './dtt-grid-target-popover.component.html',
  styleUrl: './dtt-grid-target-popover.component.scss',
})
export class DttGridTargetPopoverComponent {
  readonly store = inject(DttDashboardStore);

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

  addNodeToColumn(colId: string, index?: number) {
    const current = this.item();
    if (current.kind !== 'node') return;
    this.store.addNode(colId, current.nodeType, { ...current.layoutProps }, index);
    this.completed.emit();
  }

  addNodeAsNewColumnAt(rowId: string, colIndex: number) {
    const current = this.item();
    if (current.kind !== 'node') return;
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
    this.store.dropWidgetAnywhere(
      { kind: 'palette', type: current.nodeType, layoutProps: { ...current.layoutProps } },
      null,
      rowIndex
    );
    this.completed.emit();
  }

  applyFilter(level: 'dashboard' | 'section' | 'widget', widgetId?: string) {
    const current = this.item();
    if (current.kind !== 'filter') return;
    this.store.addScopedFilterChip(level, current.filterKey, current.filterValue, widgetId);
    this.completed.emit();
  }
}
