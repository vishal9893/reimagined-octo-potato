import { Injectable, computed, signal } from '@angular/core';
import { DttDataset, SalesRecord } from './dtt.model';
import { INITIAL_DATASETS, SAMPLE_SALES_DATA } from './dtt-sample-data';

@Injectable({ providedIn: 'root' })
export class DatasetStore {
  private readonly _datasets = signal<DttDataset[]>(INITIAL_DATASETS);

  readonly datasets = this._datasets.asReadonly();
  readonly rawRecords = signal<SalesRecord[]>(SAMPLE_SALES_DATA);
  readonly recordCount = computed(() => this.rawRecords().length);

  getDatasetById(datasetId?: string): DttDataset {
    const list = this._datasets();
    return list.find((d) => d.id === datasetId) ?? list[0];
  }

  saveVirtualDataset(name: string, sql: string, rows: Record<string, string | number>[]) {
    const cols = rows.length
      ? Object.keys(rows[0]).map((k) => ({
          name: k,
          type: (typeof rows[0][k] === 'number' ? 'number' : 'string') as 'string' | 'number',
        }))
      : [];

    const firstNum = cols.find((c) => c.type === 'number')?.name ?? 'revenue';
    const firstStr = cols.find((c) => c.type === 'string')?.name ?? 'region';

    this._datasets.update((list) => [
      ...list,
      {
        id: crypto.randomUUID(),
        name: name.trim() || `virtual_dataset_${list.length + 1}`,
        label: name.trim() || `Virtual Dataset ${list.length + 1}`,
        kind: 'virtual',
        sql,
        primaryMetric: firstNum,
        defaultDimension: firstStr,
        columns: cols,
        rows,
      },
    ]);
  }
}
