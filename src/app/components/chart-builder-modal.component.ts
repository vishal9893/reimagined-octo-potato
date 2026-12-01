import { Component, inject, signal } from '@angular/core';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import { BiDimension, BiMetric, BiWidgetVariant } from '../store/bi.model';

@Component({
  selector: 'app-chart-builder-modal',
  standalone: true,
  template: `
    <div class="backdrop" (click)="close()">
      <div class="modal" (click)="$event.stopPropagation()">
        <div class="modal-head">
          <h2>Explore &amp; Create Chart</h2>
          <button class="close-btn" (click)="close()">&times;</button>
        </div>

        <div class="form">
          <div class="field">
            <label>Chart Title</label>
            <input type="text" [value]="title()" (input)="onTitle($event)" placeholder="e.g. Revenue by Category" />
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

          <div class="row-2">
            <div class="field">
              <label>Metric</label>
              <select [value]="metric()" (change)="onMetric($event)">
                <option value="revenue">SUM(Revenue)</option>
                <option value="orders">SUM(Orders)</option>
                <option value="growth">AVG(Growth %)</option>
              </select>
            </div>

            <div class="field">
              <label>Group By (Dimension)</label>
              <select [value]="dimension()" (change)="onDimension($event)">
                <option value="region">Region</option>
                <option value="category">Category</option>
                <option value="month">Month</option>
              </select>
            </div>
          </div>
        </div>

        <div class="modal-foot">
          <button class="btn" (click)="close()">Cancel</button>
          <button class="btn primary" (click)="saveAndAdd()">Add to Dashboard</button>
        </div>
      </div>
    </div>
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }
    .modal {
      background: #fff;
      width: 440px;
      max-width: 92vw;
      border-radius: 10px;
      padding: 18px;
      box-shadow: 0 20px 40px rgba(0,0,0,0.2);
    }
    .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .modal-head h2 { margin: 0; font-size: 1.1rem; }
    .close-btn { border: none; background: transparent; font-size: 1.4rem; cursor: pointer; color: #64748b; }
    .form { display: flex; flex-direction: column; gap: 12px; }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .field { display: flex; flex-direction: column; gap: 4px; }
    label { font-size: 0.78rem; font-weight: 600; color: #475569; }
    input, select { padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.88rem; }
    .modal-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
    .btn { padding: 8px 14px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff; cursor: pointer; font-weight: 600; }
    .btn.primary { background: #20a7c9; border-color: #20a7c9; color: #fff; }
  `,
})
export class ChartBuilderModalComponent {
  private readonly store = inject(BiDashboardStore);

  readonly title = signal('Custom BI Chart');
  readonly variant = signal<BiWidgetVariant>('bar-chart');
  readonly metric = signal<BiMetric>('revenue');
  readonly dimension = signal<BiDimension>('category');

  onTitle(e: Event) { this.title.set((e.target as HTMLInputElement).value); }
  onVariant(e: Event) { this.variant.set((e.target as HTMLSelectElement).value as BiWidgetVariant); }
  onMetric(e: Event) { this.metric.set((e.target as HTMLSelectElement).value as BiMetric); }
  onDimension(e: Event) { this.dimension.set((e.target as HTMLSelectElement).value as BiDimension); }

  close() {
    this.store.isChartModalOpen.set(false);
  }

  saveAndAdd() {
    const type = this.variant() === 'data-table' ? 'grid' : 'chart';
    this.store.addChartToDashboard(type, {
      label: this.title().trim() || 'Untitled Chart',
      variant: this.variant(),
      metric: this.metric(),
      dimension: this.dimension(),
      ...(type === 'grid' ? { widgetHeight: 6 } : { columnWidth: 6 }),
    });
    this.close();
  }
}
