import { computed, signal } from '@angular/core';
import { DttDatasetStore } from '../../core/data/dtt-dataset.store';
import {
  ColorPaletteId,
  DttDimension,
  DttMetric,
  DttWidgetVariant,
  LayoutProps,
  buildWidgetLayoutProps,
  isGridVariant,
} from '../../core/models/dtt.model';

export function createChartBuilderDraft(
  datasetStore: DttDatasetStore,
  options: {
    defaultTitle: string;
    defaultDimension: DttDimension;
    datasetIdSignal?: ReturnType<typeof signal<string>>;
    autoTitleOnDatasetChange?: boolean;
  }
) {
  const datasetId = options.datasetIdSignal ?? signal('ds-sales');
  const title = signal(options.defaultTitle);
  const variant = signal<DttWidgetVariant>('bar-chart');
  const metric = signal<DttMetric>('revenue');
  const dimension = signal<DttDimension>(options.defaultDimension);
  const colorPalette = signal<ColorPaletteId | ''>('');

  const selectedDataset = computed(() => datasetStore.getDatasetById(datasetId()));
  const availableMetrics = computed(() =>
    selectedDataset().columns.filter((c) => c.type === 'number' && c.name !== 'daysAgo')
  );
  const availableDimensions = computed(() =>
    selectedDataset().columns.filter((c) => c.type === 'string' && c.name !== 'id')
  );

  const toLayoutProps = (): LayoutProps =>
    buildWidgetLayoutProps({
      datasetId: datasetId(),
      label: title(),
      variant: variant(),
      metric: metric(),
      dimension: dimension(),
      colorPalette: colorPalette(),
      isGrid: isGridVariant(variant()),
    });

  const layoutProps = computed<LayoutProps>(toLayoutProps);

  return {
    datasetId,
    title,
    variant,
    metric,
    dimension,
    colorPalette,
    selectedDataset,
    availableMetrics,
    availableDimensions,
    layoutProps,
    toNodeType: (): 'chart' | 'grid' => (isGridVariant(variant()) ? 'grid' : 'chart'),
    toLayoutProps,
    onDataset(e: Event) {
      const id = (e.target as HTMLSelectElement).value;
      datasetId.set(id);
      const ds = datasetStore.getDatasetById(id);
      metric.set(ds.primaryMetric ?? availableMetrics()[0]?.name ?? 'revenue');
      dimension.set(ds.defaultDimension ?? availableDimensions()[0]?.name ?? 'region');
      if (options.autoTitleOnDatasetChange) {
        title.set(`${ds.label ?? ds.name}: ${metric()} by ${dimension()}`);
      }
    },
    onTitle(e: Event) {
      title.set((e.target as HTMLInputElement).value);
    },
    onVariant(e: Event) {
      variant.set((e.target as HTMLSelectElement).value as DttWidgetVariant);
    },
    onMetric(e: Event) {
      metric.set((e.target as HTMLSelectElement).value);
    },
    onDimension(e: Event) {
      dimension.set((e.target as HTMLSelectElement).value);
    },
    onPalette(e: Event) {
      colorPalette.set((e.target as HTMLSelectElement).value as ColorPaletteId | '');
    },
  };
}
