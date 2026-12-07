import { Component, inject, signal } from '@angular/core';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';

@Component({
  selector: 'dtt-sql-lab-view',
  standalone: true,
  templateUrl: './dtt-sql-lab-view.component.html',
  styleUrl: './dtt-sql-lab-view.component.scss',
})
export class SqlLabViewComponent {
  readonly store = inject(DttDashboardStore);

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
    const fromMatch = query.match(/FROM\s+(\w+)/i);
    const tableName = fromMatch?.[1]?.toLowerCase();
    const ds =
      this.store.datasets().find((d) => d.name.toLowerCase() === tableName) ??
      this.store.datasets()[0];
    const baseRows = ds?.rows ?? [];

    const groupMatch = query.match(/GROUP\s+BY\s+(\w+)/i);
    if (groupMatch && ds) {
      const dim = groupMatch[1];
      const numCols = ds.columns
        .filter((c) => c.type === 'number' && c.name !== 'daysAgo')
        .slice(0, 2)
        .map((c) => c.name);
      const grouped = new Map<string, Record<string, number>>();

      for (const r of baseRows) {
        const key = String(r[dim] ?? 'Unknown');
        const cur = grouped.get(key) ?? { records: 0 };
        for (const col of numCols) {
          cur[col] = (cur[col] ?? 0) + Number(r[col] ?? 0);
        }
        cur['records'] = (cur['records'] ?? 0) + 1;
        grouped.set(key, cur);
      }

      const out = Array.from(grouped.entries()).map(([k, v]) => {
        const row: Record<string, string | number> = { [dim]: k };
        for (const col of numCols) {
          row[`total_${col}`] = Math.round(v[col] ?? 0);
        }
        row['records'] = v['records'];
        return row;
      });
      this.results.set(out);
      this.resultCols.set(out.length ? Object.keys(out[0]) : []);
      this.statusMsg.set(`Returned ${out.length} grouped rows from ${ds.name}.`);
      return;
    }

    this.results.set(baseRows);
    this.resultCols.set(baseRows.length ? Object.keys(baseRows[0]) : []);
    this.statusMsg.set(`Returned ${baseRows.length} rows from ${ds?.name ?? 'dataset'}.`);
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
