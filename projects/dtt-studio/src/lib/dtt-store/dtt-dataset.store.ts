import { Injectable, inject, signal } from '@angular/core';
import { DTT_STUDIO_CONFIG } from 'dtt-studio/config';
import { INITIAL_DATASETS } from './dtt-sample-data';
import { DttDataset } from './dtt.model';

@Injectable({ providedIn: 'root' })
export class DatasetStore {
  private readonly config = inject(DTT_STUDIO_CONFIG);
  private readonly _datasets = signal<DttDataset[]>(
    this.config.initialDatasets?.length
      ? (this.config.initialDatasets as DttDataset[])
      : INITIAL_DATASETS
  );
  readonly datasets = this._datasets.asReadonly();

  getDatasetById(datasetId?: string): DttDataset {
    const list = this._datasets();
    return list.find((d) => d.id === datasetId) ?? list[0];
  }

  saveVirtualDataset(name: string, sql: string, rows: Record<string, string | number>[]): void {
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
