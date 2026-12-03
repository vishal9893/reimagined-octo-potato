import { Component, computed, inject, signal } from '@angular/core';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import {
  BI_COLOR_PALETTES,
  BI_WIDGET_VARIANTS,
  BiDimension,
  BiMetric,
  BiWidgetVariant,
  ColorPaletteId,
  isGridVariant,
} from '../../store/bi.model';

@Component({
  selector: 'app-chart-builder-modal',
  standalone: true,
  templateUrl: './chart-builder-modal.component.html',
  styleUrl: './chart-builder-modal.component.scss',
})
export class ChartBuilderModalComponent {
  readonly store = inject(BiDashboardStore);
  readonly variants = BI_WIDGET_VARIANTS;
  readonly palettes = BI_COLOR_PALETTES;

  readonly datasetId = signal('ds-sales');
  readonly title = signal('Custom BI Chart');
  readonly variant = signal<BiWidgetVariant>('bar-chart');
  readonly metric = signal<BiMetric>('revenue');
  readonly dimension = signal<BiDimension>('category');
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
  onVariant(e: Event) { this.variant.set((e.target as HTMLSelectElement).value as BiWidgetVariant); }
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
