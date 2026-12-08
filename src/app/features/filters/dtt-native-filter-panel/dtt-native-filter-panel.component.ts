import { Component, computed, inject } from '@angular/core';
import { DttDndService, DttDropZoneDirective } from '../../../core/layout/directives/dtt-index';
import { DttDashboardStore } from '../../../core/workspace/dtt-dashboard.store';
import { DttFilterState, DragPayload } from '../../../core/models/dtt.model';
import { DttDynamicFilterControlsComponent } from '../dtt-dynamic-filter-controls/dtt-dynamic-filter-controls.component';

@Component({
  selector: 'dtt-native-filter-panel',
  standalone: true,
  imports: [DttDropZoneDirective, DttDynamicFilterControlsComponent],
  templateUrl: './dtt-native-filter-panel.component.html',
  styleUrl: './dtt-native-filter-panel.component.scss',
})
export class DttNativeFilterPanelComponent {
  readonly store = inject(DttDashboardStore);
  readonly dnd = inject(DttDndService<DragPayload>);

  readonly isFilterPayload = (p: DragPayload) => p.source === 'palette-filter';

  readonly datasetMatchSummary = computed(() =>
    this.store.datasets().map((ds) => ({
      id: ds.id,
      name: ds.label ?? ds.name,
      matched: this.store.getDatasetRowsForWidget(ds.id).rows.length,
      total: ds.rows.length,
    }))
  );

  isDraggingFilter(): boolean {
    return this.dnd.draggingPayload()?.source === 'palette-filter';
  }

  onLevelDrop(payload: DragPayload, level: 'dashboard' | 'section') {
    if (payload.source === 'palette-filter') {
      this.store.addScopedFilterChip(level, payload.filterKey, payload.filterValue);
    }
  }

  onDynamicFilterChange(evt: { key: keyof DttFilterState; value: string | number }) {
    this.store.updateFilter(evt.key, evt.value as never);
  }
}
