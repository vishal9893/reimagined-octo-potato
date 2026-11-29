# Angular 21 Superset-Style BI Dashboard Studio

Zoneless Angular 21 Business Intelligence studio inspired by Apache Superset, built on a normalized Signal Store (`BiDashboardStore`):

- **View vs. Edit Mode:** Switch cleanly between **View Mode** (clean executive dashboard with collapsible left **Native Filters** panel) and **Edit Mode** (12-column grid resizing, drag-and-drop builder palette, undo/redo).
- **12-Column Grid System:** Rows use a 12-column CSS Grid (`grid-column: span N`). Resize any column between `3`, `4`, `6`, `8`, or `12` columns in Edit Mode.
- **Native Filter Panel & Filter Drop:** Filter by Date Range, Region, Category, or Search—or drag Filter Chips onto the Filter Drop Bar.
- **Chart Explore Builder (`+ Create Chart`):** Configure chart type (`Big Number KPI`, `Bar Chart`, `Line Trend`, `Donut Share`, `Data Table`), metric, and dimension, then add directly to your dashboard.
- **Multi-Dashboard Management & Auto-Save:** Create, rename, switch, and delete dashboards with 800ms debounced `HttpClient` auto-save.

## Getting Started

```bash
npm install
npm start
```

Open `http://localhost:4200`.
