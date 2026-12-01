import { Injectable, computed, signal } from '@angular/core';
import { BiDataset, SalesRecord } from './bi.model';
import { SAMPLE_SALES_DATA } from './sample-bi-data';

@Injectable({ providedIn: 'root' })
export class DatasetStore {
  private readonly _datasets = signal<BiDataset[]>([
    {
      id: 'ds-sales',
      name: 'sales_records',
      kind: 'physical',
      columns: [
        { name: 'id', type: 'string' },
        { name: 'month', type: 'string' },
        { name: 'daysAgo', type: 'number' },
        { name: 'region', type: 'string' },
        { name: 'category', type: 'string' },
        { name: 'revenue', type: 'number' },
        { name: 'orders', type: 'number' },
        { name: 'growthPct', type: 'number' },
      ],
      rows: SAMPLE_SALES_DATA.map((r) => ({ ...r })),
    },
  ]);

  readonly datasets = this._datasets.asReadonly();
  readonly rawRecords = signal<SalesRecord[]>(SAMPLE_SALES_DATA);
  readonly recordCount = computed(() => this.rawRecords().length);

  saveVirtualDataset(name: string, sql: string, rows: Record<string, string | number>[]) {
    const cols = rows.length
      ? Object.keys(rows[0]).map((k) => ({
          name: k,
          type: (typeof rows[0][k] === 'number' ? 'number' : 'string') as 'string' | 'number',
        }))
      : [];

    this._datasets.update((list) => [
      ...list,
      {
        id: crypto.randomUUID(),
        name: name.trim() || `virtual_dataset_${list.length + 1}`,
        kind: 'virtual',
        sql,
        columns: cols,
        rows,
      },
    ]);
  }
}
