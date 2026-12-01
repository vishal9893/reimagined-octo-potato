import { Component, inject, signal } from '@angular/core';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import { BiDimension, BiMetric, BiWidgetVariant } from '../../store/bi.model';

@Component({
  selector: 'app-chart-builder-modal',
  standalone: true,
  templateUrl: './chart-builder-modal.component.html',
  styleUrl: './chart-builder-modal.component.scss',
})
export class ChartBuilderModalComponent {
  private readonly store = inject(BiDashboardStore);

  readonly title = signal('Custom BI Chart');
  readonly variant = signal<BiWidgetVariant>('bar-chart');
  readonly metric = signal<BiMetric>('revenue');
  readonly dimension = signal<BiDimension>('category');

  onTitle(e: Event) { this.title.set((e.target as HTMLInputElement).value); }
  onVariant(e: Event) { this.variant.set((e.target as HTMLSelectElement).value as BiWidgetVariant); }
  onMetric(e: Event) { this.metric.set((e.target as HTMLSelectElement).value as BiMetric); }
  onDimension(e: Event) { this.dimension.set((e.target as HTMLSelectElement).value as BiDimension); }

  close() {
    this.store.isChartModalOpen.set(false);
  }

  saveAndAdd() {
    const type = this.variant() === 'data-table' ? 'grid' : 'chart';
    this.store.addChartToDashboard(type, {
      label: this.title().trim() || 'Untitled Chart',
      variant: this.variant(),
      metric: this.metric(),
      dimension: this.dimension(),
      ...(type === 'grid' ? { widgetHeight: 6 } : { columnWidth: 6 }),
    });
    this.close();
  }
}
