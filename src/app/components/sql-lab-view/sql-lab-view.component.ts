import { Component, inject, signal } from '@angular/core';
import { BiDashboardStore } from '../../store/bi-dashboard.store';

@Component({
  selector: 'app-sql-lab-view',
  standalone: true,
  templateUrl: './sql-lab-view.component.html',
  styleUrl: './sql-lab-view.component.scss',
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
