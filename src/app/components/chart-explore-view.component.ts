import { Component, inject, signal } from '@angular/core';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import { BiDimension, BiMetric, BiWidgetVariant } from '../store/bi.model';
import { BiWidgetRendererComponent } from './bi-widget-renderer.component';

@Component({
  selector: 'app-chart-explore-view',
  standalone: true,
  imports: [BiWidgetRendererComponent],
  template: `
    <div class="explore-shell">
      <aside class="query-panel">
        <h2>Chart Builder</h2>

        <div class="field">
          <label>Dataset</label>
          <select>
            @for (ds of store.datasets(); track ds.id) {
              <option [value]="ds.id">{{ ds.name }} ({{ ds.kind }})</option>
            }
          </select>
        </div>

        <div class="field">
          <label>Chart Title</label>
          <input type="text" [value]="title()" (input)="onTitle($event)" />
        </div>

        <div class="field">
          <label>Visualization Type</label>
          <select [value]="variant()" (change)="onVariant($event)">
            <option value="kpi">Big Number KPI</option>
            <option value="bar-chart">Bar Chart</option>
            <option value="line-chart">Time-Series Line</option>
            <option value="donut-chart">Pie / Donut Share</option>
            <option value="data-table">Data Table</option>
          </select>
        </div>

        <div class="field">
          <label>Metric</label>
          <select [value]="metric()" (change)="onMetric($event)">
            <option value="revenue">SUM(revenue)</option>
            <option value="orders">SUM(orders)</option>
            <option value="growth">AVG(growthPct)</option>
          </select>
        </div>

        <div class="field">
          <label>Dimension (Group By)</label>
          <select [value]="dimension()" (change)="onDimension($event)">
            <option value="region">region</option>
            <option value="category">category</option>
            <option value="month">month</option>
          </select>
        </div>

        <button class="save-btn" (click)="addToDashboard()">
          Save &amp; Add to Active Dashboard
        </button>
      </aside>

      <section class="preview-panel">
        <div class="preview-card">
          <h3>{{ title() || 'Untitled Chart' }}</h3>
          <app-bi-widget-renderer
            [variant]="variant()"
            [metric]="metric()"
            [dimension]="dimension()"
          />
        </div>
      </section>
    </div>
  `,
  styles: `
    .explore-shell {
      display: grid;
      grid-template-columns: 300px 1fr;
      gap: 16px;
      padding: 0 16px 24px;
    }
    .query-panel {
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    h2 { margin: 0 0 4px; font-size: 1rem; }
    .field { display: flex; flex-direction: column; gap: 4px; }
    label { font-size: 0.78rem; font-weight: 600; color: #475569; }
    input, select { padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.85rem; }
    .save-btn {
      margin-top: 8px;
      padding: 10px;
      border: none;
      border-radius: 6px;
      background: #20a7c9;
      color: #fff;
      font-weight: 700;
      cursor: pointer;
    }
    .preview-panel {
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 20px;
    }
    .preview-card h3 { margin: 0 0 14px; font-size: 1.05rem; }
    @media (max-width: 820px) {
      .explore-shell { grid-template-columns: 1fr; }
    }
  `,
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
