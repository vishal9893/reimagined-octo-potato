import { Component, computed, inject, signal } from '@angular/core';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import {
  DTT_COLOR_PALETTES,
  DTT_WIDGET_VARIANTS,
  DttDimension,
  DttMetric,
  DttWidgetVariant,
  ColorPaletteId,
  isGridVariant,
} from '../../dtt-store/dtt.model';

@Component({
  selector: 'dtt-chart-builder-modal',
  standalone: true,
  templateUrl: './dtt-chart-builder-modal.component.html',
  styleUrl: './dtt-chart-builder-modal.component.scss',
})
export class ChartBuilderModalComponent {
  readonly store = inject(DttDashboardStore);
  readonly variants = DTT_WIDGET_VARIANTS;
  readonly palettes = DTT_COLOR_PALETTES;

  readonly datasetId = signal('ds-sales');
  readonly title = signal('Custom Dtt Chart');
  readonly variant = signal<DttWidgetVariant>('bar-chart');
  readonly metric = signal<DttMetric>('revenue');
  readonly dimension = signal<DttDimension>('category');
  readonly colorPalette = signal<ColorPaletteId | ''>('');

  readonly selectedDataset = computed(() => this.store.datasetStore.getDatasetById(this.datasetId()));
  readonly availableMetrics = computed(() =>
    this.selectedDataset().columns.filter((c) => c.type === 'number' && c.name !== 'daysAgo')
  );
  readonly availableDimensions = computed(() =>
    this.selectedDataset().columns.filter((c) => c.type === 'string' && c.name !== 'id')
  );

  onDataset(e: Event) {
    const id = (e.target as HTMLSelectElement).value;
    this.datasetId.set(id);
    const ds = this.store.datasetStore.getDatasetById(id);
    this.metric.set(ds.primaryMetric ?? this.availableMetrics()[0]?.name ?? 'revenue');
    this.dimension.set(ds.defaultDimension ?? this.availableDimensions()[0]?.name ?? 'region');
  }

  onTitle(e: Event) { this.title.set((e.target as HTMLInputElement).value); }
  onVariant(e: Event) { this.variant.set((e.target as HTMLSelectElement).value as DttWidgetVariant); }
  onMetric(e: Event) { this.metric.set((e.target as HTMLSelectElement).value); }
  onDimension(e: Event) { this.dimension.set((e.target as HTMLSelectElement).value); }
  onPalette(e: Event) { this.colorPalette.set((e.target as HTMLSelectElement).value as ColorPaletteId | ''); }

  close() {
    this.store.isChartModalOpen.set(false);
  }

  saveAndAdd() {
    const type = isGridVariant(this.variant()) ? 'grid' : 'chart';
    this.store.addChartToDashboard(type, {
      datasetId: this.datasetId(),
      label: this.title().trim() || 'Untitled Chart',
      variant: this.variant(),
      metric: this.metric(),
      dimension: this.dimension(),
      ...(this.colorPalette() ? { colorPalette: this.colorPalette() as ColorPaletteId } : {}),
      ...(type === 'grid' ? { widgetHeight: 7 } : { columnWidth: 6 }),
    });
    this.close();
  }
}
