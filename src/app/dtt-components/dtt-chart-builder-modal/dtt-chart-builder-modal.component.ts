import { Component, inject } from '@angular/core';
import { createChartBuilderDraft } from '../../dtt-core/dtt-utils/dtt-chart-draft.util';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import { DTT_COLOR_PALETTES, DTT_WIDGET_VARIANTS } from '../../dtt-store/dtt.model';

@Component({
  selector: 'dtt-chart-builder-modal',
  standalone: true,
  templateUrl: './dtt-chart-builder-modal.component.html',
  styleUrl: './dtt-chart-builder-modal.component.scss',
})
export class DttChartBuilderModalComponent {
  readonly store = inject(DttDashboardStore);
  readonly variants = DTT_WIDGET_VARIANTS;
  readonly palettes = DTT_COLOR_PALETTES;

  private readonly draft = createChartBuilderDraft(this.store.datasetStore, {
    defaultTitle: 'Custom Dtt Chart',
    defaultDimension: 'category',
  });

  readonly datasetId = this.draft.datasetId;
  readonly title = this.draft.title;
  readonly variant = this.draft.variant;
  readonly metric = this.draft.metric;
  readonly dimension = this.draft.dimension;
  readonly colorPalette = this.draft.colorPalette;
  readonly availableMetrics = this.draft.availableMetrics;
  readonly availableDimensions = this.draft.availableDimensions;

  onDataset = (e: Event) => this.draft.onDataset(e);
  onTitle = (e: Event) => this.draft.onTitle(e);
  onVariant = (e: Event) => this.draft.onVariant(e);
  onMetric = (e: Event) => this.draft.onMetric(e);
  onDimension = (e: Event) => this.draft.onDimension(e);
  onPalette = (e: Event) => this.draft.onPalette(e);

  close() {
    this.store.isChartModalOpen.set(false);
  }

  saveAndAdd() {
    this.store.addChartToDashboard(this.draft.toNodeType(), this.draft.toLayoutProps());
    this.close();
  }
}
