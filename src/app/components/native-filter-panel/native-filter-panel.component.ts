import { Component, computed, inject } from '@angular/core';
import { BiDndService, BiDropZoneDirective } from '../../dnd';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import { BiFilterState, DragPayload } from '../../store/bi.model';

@Component({
  selector: 'app-native-filter-panel',
  standalone: true,
  imports: [BiDropZoneDirective],
  templateUrl: './native-filter-panel.component.html',
  styleUrl: './native-filter-panel.component.scss',
})
export class NativeFilterPanelComponent {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);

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

  onSelect(
    key: 'dateRange' | 'region' | 'category' | 'month' | 'channel' | 'priority',
    event: Event
  ) {
    this.store.updateFilter(key, (event.target as HTMLSelectElement).value as never);
  }

  onMinValue(event: Event) {
    const val = Number((event.target as HTMLInputElement | HTMLSelectElement).value);
    this.store.updateFilter('minValue', Number.isNaN(val) ? 0 : val);
  }

  onSearch(event: Event) {
    this.store.updateFilter('search', (event.target as HTMLInputElement).value);
  }
}
