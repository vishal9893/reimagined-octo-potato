import { Component, inject, signal } from '@angular/core';
import { BiDashboardStore } from '../store/bi-dashboard.store';

@Component({
  selector: 'app-sql-lab-view',
  standalone: true,
  template: `
    <div class="sqllab-shell">
      <aside class="schema-panel">
        <h3>Database Schema</h3>
        @for (ds of store.datasets(); track ds.id) {
          <div class="table-box">
            <div class="table-name">{{ ds.name }}</div>
            <ul>
              @for (col of ds.columns; track col.name) {
                <li>
                  <span>{{ col.name }}</span>
                  <span class="type">{{ col.type }}</span>
                </li>
              }
            </ul>
          </div>
        }
      </aside>

      <section class="editor-panel">
        <div class="editor-bar">
          <h3>SQL Lab</h3>
          <div class="btns">
            <button class="btn primary" (click)="runQuery()">Run Query</button>
            <button class="btn" [disabled]="!results().length" (click)="saveDataset()">
              Save as Virtual Dataset
            </button>
          </div>
        </div>

        <textarea
          class="sql-input"
          rows="6"
          [value]="sql()"
          (input)="onSqlInput($event)"
        ></textarea>

        @if (statusMsg(); as msg) {
          <div class="status-msg">{{ msg }}</div>
        }

        <div class="results-box">
          @if (results().length) {
            <table>
              <thead>
                <tr>
                  @for (col of resultCols(); track col) {
                    <th>{{ col }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (row of results(); track $index) {
                  <tr>
                    @for (col of resultCols(); track col) {
                      <td>{{ row[col] }}</td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="empty">Click "Run Query" to execute SQL against sales_records.</p>
          }
        </div>
      </section>
    </div>
  `,
  styles: `
    .sqllab-shell { display: grid; grid-template-columns: 240px 1fr; gap: 16px; padding: 0 16px 24px; }
    .schema-panel, .editor-panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; }
    h3 { margin: 0 0 10px; font-size: 0.95rem; }
    .table-name { font-weight: 700; font-size: 0.84rem; color: #0e7490; margin-bottom: 6px; }
    ul { list-style: none; padding: 0; margin: 0 0 12px; font-size: 0.8rem; }
    li { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px solid #f1f5f9; }
    .type { color: #64748b; font-size: 0.72rem; }
    .editor-bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .btns { display: flex; gap: 8px; }
    .btn { padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff; font-weight: 600; cursor: pointer; font-size: 0.82rem; }
    .btn.primary { background: #20a7c9; border-color: #20a7c9; color: #fff; }
    .sql-input {
      width: 100%;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.86rem;
      padding: 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #0f172a;
      color: #e2e8f0;
    }
    .status-msg { margin: 8px 0; font-size: 0.8rem; color: #0e7490; font-weight: 600; }
    .results-box { margin-top: 12px; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
    th, td { text-align: left; padding: 7px 10px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f8fafc; font-weight: 600; }
    .empty { color: #94a3b8; font-size: 0.84rem; text-align: center; padding: 20px; }
    @media (max-width: 820px) { .sqllab-shell { grid-template-columns: 1fr; } }
  `,
})
export class SqlLabViewComponent {
  readonly store = inject(BiDashboardStore);

  readonly sql = signal(
    'SELECT region, SUM(revenue) AS total_revenue, SUM(orders) AS total_orders FROM sales_records GROUP BY region'
  );
  readonly results = signal<Record<string, string | number>[]>([]);
  readonly resultCols = signal<string[]>([]);
  readonly statusMsg = signal<string | null>(null);

  onSqlInput(e: Event) {
    this.sql.set((e.target as HTMLTextAreaElement).value);
  }

  runQuery() {
    const query = this.sql().trim();
    const baseRows = this.store.datasets()[0]?.rows ?? [];

    // Lightweight in-browser SQL evaluator supporting GROUP BY region/category/month
    const groupMatch = query.match(/GROUP\s+BY\s+(\w+)/i);
    if (groupMatch) {
      const dim = groupMatch[1];
      const grouped = new Map<string, { revenue: number; orders: number; count: number }>();
      for (const r of baseRows) {
        const key = String(r[dim] ?? 'Unknown');
        const cur = grouped.get(key) ?? { revenue: 0, orders: 0, count: 0 };
        cur.revenue += Number(r['revenue'] ?? 0);
        cur.orders += Number(r['orders'] ?? 0);
        cur.count += 1;
        grouped.set(key, cur);
      }
      const out = Array.from(grouped.entries()).map(([k, v]) => ({
        [dim]: k,
        total_revenue: v.revenue,
        total_orders: v.orders,
        records: v.count,
      }));
      this.results.set(out);
      this.resultCols.set(out.length ? Object.keys(out[0]) : []);
      this.statusMsg.set(`Returned ${out.length} grouped rows.`);
      return;
    }

    this.results.set(baseRows);
    this.resultCols.set(baseRows.length ? Object.keys(baseRows[0]) : []);
    this.statusMsg.set(`Returned ${baseRows.length} rows.`);
  }

  saveDataset() {
    const rows = this.results();
    if (!rows.length) return;
    this.store.saveVirtualDataset(
      `query_result_${this.store.datasets().length}`,
      this.sql(),
      rows
    );
    this.statusMsg.set('Saved as Virtual Dataset! View it in the Datasets tab.');
  }
}
