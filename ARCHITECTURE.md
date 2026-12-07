# Angular 21 Dtt Studio â€” Modular Architecture & Extension Guide

The workspace is structured around **declarative registries**, **pure utilities**, **Signal stores**, and **lazy-loaded feature routes** so new filters, charts, palettes, and datasets can be added with minimal edits.

## Folder Structure

- `src/app/dtt-core/dtt-registries/` â€” Single-source-of-truth configuration registries:
  - `filter.registry.ts` (`DTT_FILTER_DEFINITIONS`)
  - `widget.registry.ts` (`DTT_WIDGET_VARIANTS`, `isGridVariant`)
  - `palette.registry.ts` (`DTT_COLOR_PALETTES`, `getPaletteColors`, `hexToRgba`)
- `src/app/dtt-core/dtt-utils/` â€” Pure, reusable helpers:
  - `widget-aggregators.util.ts` (KPI, Bar, Stacked Column, Line/Area, Donut, Scatter, Matrix Heatmap/Pivot, Scorecard math + metric formatting)
  - `csv-export.util.ts` (`exportRowsToCsv`)
- `src/app/dtt-store/` â€” Modular Signal state stores:
  - `dtt.model.ts` (domain types & registry re-exports)
  - `dataset.store.ts` (physical & SQL-Lab virtual datasets)
  - `filter.store.ts` (`FilterStore` + pure `filterDatasetRows`)
  - `node-tree.store.ts` (normalized signal map, undo/redo, JSON import/export)
  - `dtt-dashboard.store.ts` (facade coordinating layout, theme, palette, filters, auto-save)
- `src/app/dtt-components/` â€” Studio UI & shared UI controls:
  - `shared/dtt-dynamic-filter-controls/` (schema-driven filter bar rendered in both Studio and Publish)
  - `dtt-widget-renderer/` (single chart/grid renderer supporting Studio and external Publish data)
  - `studio/`, `layout-toolbar/`, `layout-node/`, `widget-palette/`, `native-filter-panel/`, `dashboard-tabs/`, `chart-builder-modal/`, `chart-explore-view/`, `sql-lab-view/`, `datasets-view/`
- `src/app/dtt-publish/` â€” Self-contained lazy-loaded `/publish` feature (`publish.routes.ts`, `publish.store.ts`, `publish-node.component.*`, `publish-dashboard.component.*`).

## How to Extend Features

### 1. Add a New Filter
1. Add the field to `DttFilterState` and `createDefaultFilters()` in `src/app/dtt-core/dtt-registries/dtt-filter.registry.ts`.
2. Add one `DttFilterDefinition` entry to `DTT_FILTER_DEFINITIONS` (label, `controlType`, `options`, `isActive`, `matchRow`).
- Automatically updates: Studio Filter Panel, Publish Filter Bar, Studio Global Filter Pills, Scoped Filter Dropdowns, and Filtering Engine.

### 2. Add a New Chart or Grid Variant
1. Add the variant ID to `DttWidgetVariant` and `DTT_WIDGET_VARIANTS` in `src/app/dtt-core/dtt-registries/dtt-widget.registry.ts`.
2. Add any pure aggregation helper in `src/app/dtt-core/dtt-utils/dtt-widget-aggregators.util.ts`.
3. Add the `@case` block in `src/app/dtt-components/dtt-widget-renderer/dtt-widget-renderer.component.html`.
- Automatically updates: Chart Builder Modal, Chart Explore View, and Edit Mode Widget Switcher.

### 3. Add a New Color Palette
1. Add the ID to `ColorPaletteId` and entry to `DTT_COLOR_PALETTES` in `src/app/dtt-core/dtt-registries/dtt-palette.registry.ts`.
- Automatically updates: Studio Toolbar Picker, Publish Selector, Per-Widget Override, and Chart Builders.

### 4. Add a New Dataset
1. Add a `DttDataset` entry to `INITIAL_DATASETS` in `src/app/dtt-store/dtt-sample-data.ts`.
- Automatically updates: Datasets View, Chart Builders, SQL Lab Schema & Queries, and Filter Match Summary.
