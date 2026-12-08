import { Component, inject } from '@angular/core';
import { createChartBuilderDraft } from '../dtt-chart-draft.util';
import { DttDashboardStore } from '../../../core/workspace/dtt-dashboard.store';
import { DTT_COLOR_PALETTES, DTT_WIDGET_VARIANTS } from '../../../core/models/dtt.model';
import { DttWidgetRendererComponent } from '../../widgets/dtt-widget-renderer/dtt-widget-renderer.component';

@Component({
  selector: 'dtt-chart-explore-view',
  standalone: true,
  imports: [DttWidgetRendererComponent],
  templateUrl: './dtt-chart-explore-view.component.html',
  styleUrl: './dtt-chart-explore-view.component.scss',
})
export class DttChartExploreViewComponent {
  readonly store = inject(DttDashboardStore);
  readonly variants = DTT_WIDGET_VARIANTS;
  readonly palettes = DTT_COLOR_PALETTES;

  private readonly draft = createChartBuilderDraft(this.store.datasetStore, {
    defaultTitle: 'Revenue by Region',
    defaultDimension: 'region',
    datasetIdSignal: this.store.selectedExploreDatasetId,
    autoTitleOnDatasetChange: true,
  });

  readonly datasetId = this.draft.datasetId;
  readonly title = this.draft.title;
  readonly variant = this.draft.variant;
  readonly metric = this.draft.metric;
  readonly dimension = this.draft.dimension;
  readonly colorPalette = this.draft.colorPalette;
  readonly availableMetrics = this.draft.availableMetrics;
  readonly availableDimensions = this.draft.availableDimensions;
  readonly previewLayoutProps = this.draft.layoutProps;

  onDataset = (e: Event) => this.draft.onDataset(e);
  onTitle = (e: Event) => this.draft.onTitle(e);
  onVariant = (e: Event) => this.draft.onVariant(e);
  onMetric = (e: Event) => this.draft.onMetric(e);
  onDimension = (e: Event) => this.draft.onDimension(e);
  onPalette = (e: Event) => this.draft.onPalette(e);

  addToDashboard() {
    this.store.addChartToDashboard(this.draft.toNodeType(), this.draft.toLayoutProps());
    this.store.activeModule.set('dashboards');
  }
}
