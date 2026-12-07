// Library Config, Providers & Routes
export {
  DEFAULT_DTT_STUDIO_CONFIG,
  DTT_API_ENDPOINTS,
  DTT_STORAGE_KEYS,
  DTT_STUDIO_CONFIG,
  buildDttRoute,
  dttMockLayoutInterceptor,
  getDashboardsEndpoint,
  getDttStorageKey,
  getSqlMetadataEndpoint,
  loadDefaultSqlMetadata,
  mockLayoutInterceptor,
  provideDttStudio,
  type DttStudioConfig,
} from 'dtt-studio/config';
export { DTT_STUDIO_ROUTES } from './lib/dtt-studio.routes';
export { DTT_PUBLISH_ROUTES, PUBLISH_ROUTES } from './lib/dtt-publish/dtt-publish.routes';

// Standalone Components (embed directly in any host template)
export { StudioComponent } from './lib/dtt-components/dtt-studio/dtt-studio.component';
export { LayoutToolbarComponent } from './lib/dtt-components/dtt-layout-toolbar/dtt-layout-toolbar.component';
export { LayoutNodeComponent } from './lib/dtt-components/dtt-layout-node/dtt-layout-node.component';
export { DashboardTabsComponent } from './lib/dtt-components/dtt-dashboard-tabs/dtt-dashboard-tabs.component';
export { WidgetPaletteComponent } from './lib/dtt-components/dtt-widget-palette/dtt-widget-palette.component';
export {
  GridTargetPopoverComponent,
  type PlacementTargetItem,
} from './lib/dtt-components/dtt-widget-palette/dtt-grid-target-popover.component';
export { NativeFilterPanelComponent } from './lib/dtt-components/dtt-native-filter-panel/dtt-native-filter-panel.component';
export { DynamicFilterControlsComponent } from './lib/dtt-components/dtt-shared/dtt-dynamic-filter-controls/dtt-dynamic-filter-controls.component';
export { ChartBuilderModalComponent } from './lib/dtt-components/dtt-chart-builder-modal/dtt-chart-builder-modal.component';
export { ChartExploreViewComponent } from './lib/dtt-components/dtt-chart-explore-view/dtt-chart-explore-view.component';
export { SqlLabViewComponent } from './lib/dtt-components/dtt-sql-lab-view/dtt-sql-lab-view.component';
export { DatasetsViewComponent } from './lib/dtt-components/dtt-datasets-view/dtt-datasets-view.component';
export { DttWidgetRendererComponent } from './lib/dtt-components/dtt-widget-renderer/dtt-widget-renderer.component';
export { PublishDashboardComponent } from './lib/dtt-publish/dtt-publish-dashboard.component';
export { PublishNodeComponent } from './lib/dtt-publish/dtt-publish-node.component';

// Stores
export { DttDashboardStore } from './lib/dtt-store/dtt-dashboard.store';
export { NodeTreeStore } from './lib/dtt-store/dtt-node-tree.store';
export { FilterStore, DEFAULT_FILTERS } from './lib/dtt-store/dtt-filter.store';
export { DatasetStore } from './lib/dtt-store/dtt-dataset.store';
export { DashboardCatalogStore, type DashboardCatalogEntry } from './lib/dtt-store/dtt-catalog.store';
export { DttThemeStore, type DttThemeMode } from './lib/dtt-store/dtt-theme.store';
export {
  DttPersistenceStore,
  hasAnyWidgetInNodes,
  type WorkspaceSaveContext,
} from './lib/dtt-store/dtt-persistence.store';
export {
  DttSqlCatalogStore,
  type DttSqlColumnMeta,
  type DttSqlDatabaseMeta,
  type DttSqlDialect,
  type DttSqlDialectMeta,
  type DttSqlFunctionMeta,
  type DttSqlJoinCondition,
  type DttSqlJoinMeta,
  type DttSqlMetadataCatalog,
  type DttSqlPresetQuery,
  type DttSqlTableMeta,
} from './lib/dtt-store/dtt-sql-catalog.store';
export { PublishStore } from './lib/dtt-publish/dtt-publish.store';

// Drag-and-Drop & Resize Directives
export {
  DttDndService,
  DttDraggableDirective,
  DttDropZoneDirective,
  DttHeightResizeDirective,
  DttWidthResizeDirective,
} from './lib/dtt-dnd/dtt-index';

// Models, Registries & Utilities
export * from './lib/dtt-store/dtt.model';
export { DEFAULT_SECTIONS, INITIAL_DATASETS, createBlankSectionLayout } from './lib/dtt-store/dtt-sample-data';
export * from './lib/dtt-core/dtt-utils/dtt-scoped-filters.util';
export * from './lib/dtt-core/dtt-utils/dtt-sql-engine.util';
export * from './lib/dtt-core/dtt-utils/dtt-widget-aggregators.util';
export * from './lib/dtt-core/dtt-utils/dtt-csv-export.util';
export * from './lib/dtt-core/dtt-utils/dtt-chart-draft.util';
