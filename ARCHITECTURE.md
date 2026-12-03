# Angular 21 BI Studio — Modular Architecture & Extension Guide

The workspace is structured around **declarative registries**, **pure utilities**, **Signal stores**, and **lazy-loaded feature routes** so new filters, charts, palettes, and datasets can be added with minimal edits.

## Folder Structure

- `src/app/core/registries/` — Single-source-of-truth configuration registries:
  - `filter.registry.ts` (`BI_FILTER_DEFINITIONS`)
  - `widget.registry.ts` (`BI_WIDGET_VARIANTS`, `isGridVariant`)
  - `palette.registry.ts` (`BI_COLOR_PALETTES`, `getPaletteColors`, `hexToRgba`)
- `src/app/core/utils/` — Pure, reusable helpers:
  - `widget-aggregators.util.ts` (KPI, Bar, Stacked Column, Line/Area, Donut, Scatter, Matrix Heatmap/Pivot, Scorecard math + metric formatting)
  - `csv-export.util.ts` (`exportRowsToCsv`)
- `src/app/store/` — Modular Signal state stores:
  - `bi.model.ts` (domain types & registry re-exports)
  - `dataset.store.ts` (physical & SQL-Lab virtual datasets)
  - `filter.store.ts` (`FilterStore` + pure `filterDatasetRows`)
  - `node-tree.store.ts` (normalized signal map, undo/redo, JSON import/export)
  - `bi-dashboard.store.ts` (facade coordinating layout, theme, palette, filters, auto-save)
- `src/app/components/` — Studio UI & shared UI controls:
  - `shared/dynamic-filter-controls/` (schema-driven filter bar rendered in both Studio and Publish)
  - `bi-widget-renderer/` (single chart/grid renderer supporting Studio and external Publish data)
  - `studio/`, `layout-toolbar/`, `layout-node/`, `widget-palette/`, `native-filter-panel/`, `dashboard-tabs/`, `chart-builder-modal/`, `chart-explore-view/`, `sql-lab-view/`, `datasets-view/`
- `src/app/publish/` — Self-contained lazy-loaded `/publish` feature (`publish.routes.ts`, `publish.store.ts`, `publish-node.component.*`, `publish-dashboard.component.*`).

## How to Extend Features

### 1. Add a New Filter
1. Add the field to `BiFilterState` and `createDefaultFilters()` in `src/app/core/registries/filter.registry.ts`.
2. Add one `FilterDefinition` entry to `BI_FILTER_DEFINITIONS` (label, `controlType`, `options`, `isActive`, `matchRow`).
- Automatically updates: Studio Filter Panel, Publish Filter Bar, Studio Global Filter Pills, Scoped Filter Dropdowns, and Filtering Engine.

### 2. Add a New Chart or Grid Variant
1. Add the variant ID to `BiWidgetVariant` and `BI_WIDGET_VARIANTS` in `src/app/core/registries/widget.registry.ts`.
2. Add any pure aggregation helper in `src/app/core/utils/widget-aggregators.util.ts`.
3. Add the `@case` block in `src/app/components/bi-widget-renderer/bi-widget-renderer.component.html`.
- Automatically updates: Chart Builder Modal, Chart Explore View, and Edit Mode Widget Switcher.

### 3. Add a New Color Palette
1. Add the ID to `ColorPaletteId` and entry to `BI_COLOR_PALETTES` in `src/app/core/registries/palette.registry.ts`.
- Automatically updates: Studio Toolbar Picker, Publish Selector, Per-Widget Override, and Chart Builders.

### 4. Add a New Dataset
1. Add a `BiDataset` entry to `INITIAL_DATASETS` in `src/app/store/sample-bi-data.ts`.
- Automatically updates: Datasets View, Chart Builders, SQL Lab Schema & Queries, and Filter Match Summary.
