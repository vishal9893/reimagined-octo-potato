import { Component, inject, signal } from '@angular/core';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import { BiDimension, BiMetric, BiWidgetVariant } from '../../store/bi.model';
import { BiWidgetRendererComponent } from '../bi-widget-renderer/bi-widget-renderer.component';

@Component({
  selector: 'app-chart-explore-view',
  standalone: true,
  imports: [BiWidgetRendererComponent],
  templateUrl: './chart-explore-view.component.html',
  styleUrl: './chart-explore-view.component.scss',
})
export class ChartExploreViewComponent {
  readonly store = inject(BiDashboardStore);

  readonly title = signal('Revenue by Region');
  readonly variant = signal<BiWidgetVariant>('bar-chart');
  readonly metric = signal<BiMetric>('revenue');
  readonly dimension = signal<BiDimension>('region');

  onTitle(e: Event) { this.title.set((e.target as HTMLInputElement).value); }
  onVariant(e: Event) { this.variant.set((e.target as HTMLSelectElement).value as BiWidgetVariant); }
  onMetric(e: Event) { this.metric.set((e.target as HTMLSelectElement).value as BiMetric); }
  onDimension(e: Event) { this.dimension.set((e.target as HTMLSelectElement).value as BiDimension); }

  addToDashboard() {
    const type = this.variant() === 'data-table' ? 'grid' : 'chart';
    this.store.addChartToDashboard(type, {
      label: this.title().trim() || 'New Chart',
      variant: this.variant(),
      metric: this.metric(),
      dimension: this.dimension(),
      ...(type === 'grid' ? { widgetHeight: 6 } : { columnWidth: 6 }),
    });
    this.store.activeModule.set('dashboards');
  }
}
