# Angular 21 Dtt Studio — Modular Architecture & Extension Guide

The workspace is structured around **declarative registries**, **pure utilities**, **modular Signal stores**, and **lazy-loaded feature routes** so new properties, filters, charts, palettes, and datasets can be added from one place.

## Folder Structure

- `src/app/dtt-core/dtt-registries/` — Single-source-of-truth configuration registries:
  - `dtt-node-props.registry.ts` (`DTT_NODE_PROP_DEFINITIONS`, `LayoutProps`, `resolveWidgetConfig`, `buildWidgetLayoutProps`)
  - `dtt-filter.registry.ts` (`DTT_FILTER_DEFINITIONS`, `createDefaultFilters`)
  - `dtt-widget.registry.ts` (`DTT_WIDGET_VARIANTS`, `isGridVariant`)
  - `dtt-palette.registry.ts` (`DTT_COLOR_PALETTES`, `getPaletteColors`, `applyPaletteCssVars`, `hexToRgba`)
- `src/app/dtt-core/dtt-utils/` — Pure, reusable helpers:
  - `dtt-scoped-filters.util.ts` (shared global/cross/scoped chip matching & mutation helpers)
  - `dtt-chart-draft.util.ts` (`createChartBuilderDraft` shared across Modal & Explore View)
  - `dtt-widget-aggregators.util.ts` (KPI, Bar, Stacked Column, Line/Area, Donut, Scatter, Matrix Heatmap/Pivot, Scorecard math + metric formatting)
  - `dtt-csv-export.util.ts` (`exportRowsToCsv`)
- `src/app/dtt-store/` — Modular Signal state stores:
  - `dtt-storage.config.ts` (`DTT_STORAGE_KEYS`, `DTT_API_ENDPOINTS`)
  - `dtt.model.ts` (domain types & registry re-exports)
  - `dtt-sample-data.ts` (`INITIAL_DATASETS`, `DEFAULT_SECTIONS`, `createBlankSectionLayout`)
  - `dtt-theme.store.ts` (`DttThemeStore`: light/dark theme + color palette CSS vars)
  - `dtt-persistence.store.ts` (`DttPersistenceStore`: debounced auto-save, `saveNow`, saving/error signals)
  - `dtt-catalog.store.ts` (`DashboardCatalogStore`: saved dashboards CRUD)
  - `dtt-dataset.store.ts` (`DatasetStore`: physical & SQL-Lab virtual datasets)
  - `dtt-filter.store.ts` (`FilterStore`: global, cross-filter & scoped chips)
  - `dtt-node-tree.store.ts` (`NodeTreeStore`: normalized flat signal map, undo/redo, JSON import/export)
  - `dtt-dashboard.store.ts` (`DttDashboardStore`: concise facade composing all sub-stores)
- `src/app/dtt-components/` — Studio UI & shared UI controls:
  - `dtt-shared/dtt-dynamic-filter-controls/` (schema-driven filter bar rendered in both Studio and Publish)
  - `dtt-widget-renderer/` (single chart/grid renderer resolving `LayoutProps` via `resolveWidgetConfig`)
  - `dtt-studio/`, `dtt-layout-toolbar/`, `dtt-layout-node/`, `dtt-widget-palette/`, `dtt-native-filter-panel/`, `dtt-dashboard-tabs/`, `dtt-chart-builder-modal/`, `dtt-chart-explore-view/`, `dtt-sql-lab-view/`, `dtt-datasets-view/`
- `src/app/dtt-publish/` — Self-contained lazy-loaded `/publish` feature (`dtt-publish.routes.ts`, `dtt-publish.store.ts`, `dtt-publish-node.component.*`, `dtt-publish-dashboard.component.*`).

## How to Extend Features

### 1. Add a New Node or Widget Property
1. Add the field to `LayoutProps` and one `DttNodePropDefinition` entry to `DTT_NODE_PROP_DEFINITIONS` in `src/app/dtt-core/dtt-registries/dtt-node-props.registry.ts` (set `showInEditHeader: true` to show it in Edit Mode, and `deleteWhenEmpty: true` if clearing it should remove the key).
2. Read the property in `resolveWidgetConfig()` / `DttWidgetRendererComponent` if rendered visually.
- Automatically updates: `NodeTreeStore` normalization/undo/redo, Edit Mode property controls in `dtt-layout-node`, and `DttWidgetRendererComponent` config binding across Studio and Publish.

### 2. Add a New Filter
1. Add the field to `DttFilterState` and one `DttFilterDefinition` entry to `DTT_FILTER_DEFINITIONS` in `src/app/dtt-core/dtt-registries/dtt-filter.registry.ts` (`createDefaultFilters()` derives defaults automatically).
- Automatically updates: Studio Filter Panel, Publish Filter Bar, Studio Global Filter Pills, Scoped Filter Dropdowns, Active Filter Counts, and Filtering Engine.

### 3. Add a New Chart or Grid Variant
1. Add the variant ID to `DttWidgetVariant` and `DTT_WIDGET_VARIANTS` in `src/app/dtt-core/dtt-registries/dtt-widget.registry.ts`.
2. Add any pure aggregation helper in `src/app/dtt-core/dtt-utils/dtt-widget-aggregators.util.ts`.
3. Add the `@case` block in `src/app/dtt-components/dtt-widget-renderer/dtt-widget-renderer.component.html`.
- Automatically updates: Chart Builder Modal, Chart Explore View, and Edit Mode Widget Switcher.

### 4. Add a New Color Palette
1. Add the ID to `ColorPaletteId` and entry to `DTT_COLOR_PALETTES` in `src/app/dtt-core/dtt-registries/dtt-palette.registry.ts`.
- Automatically updates: Studio Toolbar Picker, Publish Selector, Per-Widget Override, and Chart Builders.

### 5. Add a New Dataset
1. Add a `DttDataset` entry to `INITIAL_DATASETS` in `src/app/dtt-store/dtt-sample-data.ts`.
- Automatically updates: Datasets View, Chart Builders, SQL Lab Schema & Queries, and Filter Match Summary.
