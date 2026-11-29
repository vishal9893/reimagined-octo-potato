import { Component, inject } from '@angular/core';
import { BiDashboardStore } from '../store/bi-dashboard.store';

@Component({
  selector: 'app-datasets-view',
  standalone: true,
  template: `
    <div class="ds-shell">
      <div class="ds-card">
        <h2>Datasets</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Columns</th>
              <th>Rows</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            @for (ds of store.datasets(); track ds.id) {
              <tr>
                <td><strong>{{ ds.name }}</strong></td>
                <td><span class="badge" [class.virtual]="ds.kind === 'virtual'">{{ ds.kind }}</span></td>
                <td>{{ ds.columns.length }}</td>
                <td>{{ ds.rows.length }}</td>
                <td>
                  <button class="btn" (click)="store.activeModule.set('charts')">
                    Create Chart
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    .ds-shell { padding: 0 16px 24px; }
    .ds-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; }
    h2 { margin: 0 0 12px; font-size: 1.05rem; }
    table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f8fafc; color: #475569; }
    .badge { padding: 2px 8px; border-radius: 999px; font-size: 0.74rem; font-weight: 600; background: #e2e8f0; }
    .badge.virtual { background: #ecfeff; color: #0e7490; }
    .btn { padding: 5px 10px; border: 1px solid #20a7c9; background: #ecfeff; color: #0e7490; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 0.8rem; }
  `,
})
export class DatasetsViewComponent {
  readonly store = inject(BiDashboardStore);
}
