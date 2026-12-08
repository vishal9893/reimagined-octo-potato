import { EnvironmentProviders, Injector, inject, makeEnvironmentProviders } from '@angular/core';
import { DTT_VIRTUAL_SQL_EXECUTOR } from '../../core/data/dtt-data-pipeline';
import { DttSqlCatalogStore } from './dtt-sql-catalog.store';
import { executeSqlQuery } from './dtt-sql-engine.util';

export function provideDttSqlLab(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: DTT_VIRTUAL_SQL_EXECUTOR,
      useFactory: () => {
        const injector = inject(Injector);
        return (sql: string) => {
          const sqlCatalog = injector.get(DttSqlCatalogStore);
          const exec = executeSqlQuery(sql, sqlCatalog);
          return !exec.errorMsg && exec.rows.length ? exec.rows : null;
        };
      },
    },
  ]);
}
