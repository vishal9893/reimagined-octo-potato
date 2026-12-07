import { Injectable, signal } from '@angular/core';
import { generateId } from '../dtt-core/dtt-utils/dtt-id-generator.util';
import { DttDataset } from './dtt.model';
import { INITIAL_DATASETS } from './dtt-sample-data';

@Injectable({ providedIn: 'root' })
export class DatasetStore {
  private readonly _datasets = signal<DttDataset[]>(INITIAL_DATASETS);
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
        id: generateId(),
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
