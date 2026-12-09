import { Component, computed, inject, signal } from '@angular/core';
import {
  DttDndService,
  DttDraggableDirective,
  DttDropZoneDirective,
} from '../../dtt-directive/dtt-index';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import {
  DragPayload,
  DttFieldItem,
  DttFilterScopeLevel,
  DttFilterState,
  ScopedFilterChip,
  isFilterDragPayload,
} from '../../dtt-store/dtt.model';
import { DttDynamicFilterControlsComponent } from '../dtt-shared/dtt-dynamic-filter-controls/dtt-dynamic-filter-controls.component';

@Component({
  selector: 'dtt-native-filter-panel',
  standalone: true,
  imports: [DttDropZoneDirective, DttDraggableDirective, DttDynamicFilterControlsComponent],
  templateUrl: './dtt-native-filter-panel.component.html',
  styleUrl: './dtt-native-filter-panel.component.scss',
})
export class DttNativeFilterPanelComponent {
  readonly store = inject(DttDashboardStore);
  readonly dnd = inject(DttDndService<DragPayload>);

  readonly showFieldsList = signal(true);
  readonly panelFieldSearch = signal('');
  readonly panelCategoryFilter = signal<'all' | 'Dimension' | 'Metric'>('all');

  readonly isFilterPayload = (p: DragPayload) => isFilterDragPayload(p);

  readonly activeFieldKeyList = computed(() => [...this.store.activeChartFieldNames()]);

  readonly filteredChartFieldGroups = computed(() => {
    const q = this.panelFieldSearch().trim().toLowerCase();
    const catFilter = this.panelCategoryFilter();

    return this.store
      .chartGroupedFields()
      .map((grp) => ({
        ...grp,
        fields: grp.fields.filter((f) => {
          const cat = f.categoryLabel ?? (f.type === 'number' ? 'Metric' : 'Dimension');
          if (catFilter !== 'all' && cat !== catFilter) return false;
          if (!q) return true;
          return (
            f.label.toLowerCase().includes(q) ||
            grp.chartName.toLowerCase().includes(q) ||
            cat.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((grp) => grp.isLoading || grp.fields.length > 0);
  });

  readonly datasetMatchSummary = computed(() =>
    this.store.datasets().map((ds) => ({
      id: ds.id,
      name: ds.label ?? ds.name,
      matched: this.store.getDatasetRowsForWidget(ds.id).rows.length,
      total: ds.rows.length,
    }))
  );

  isDraggingFilter(): boolean {
    return isFilterDragPayload(this.dnd.draggingPayload());
  }

  onLevelDrop(payload: DragPayload, level: DttFilterScopeLevel, targetId?: string) {
    this.store.applyDroppedFilter(level, payload, targetId);
  }

  toFieldPayload(f: DttFieldItem): DragPayload {
    return { source: 'palette-field', field: f, data: f.data };
  }

  toScopedFilterPayload(
    chip: ScopedFilterChip,
    fromLevel: DttFilterScopeLevel,
    fromTargetId?: string
  ): DragPayload {
    return { source: 'scoped-filter', chip, fromLevel, fromTargetId };
  }

  quickApplyField(f: DttFieldItem, level: 'dashboard' | 'section') {
    this.store.applyDroppedFilter(level, this.toFieldPayload(f));
  }

  formatObjectTooltip(data?: Record<string, unknown>): string {
    return data ? JSON.stringify(data) : '';
  }

  onDynamicFilterChange(evt: { key: keyof DttFilterState; value: string | number }) {
    this.store.updateFilter(evt.key, evt.value as never);
  }
}
