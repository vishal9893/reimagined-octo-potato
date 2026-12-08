import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { DTT_ROW_TRANSFORMER } from '../../core/data/dtt-data-pipeline';
import { DttFilterStore } from './dtt-filter.store';

export function provideDttFilters(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: DTT_ROW_TRANSFORMER, useExisting: DttFilterStore, multi: true },
  ]);
}
