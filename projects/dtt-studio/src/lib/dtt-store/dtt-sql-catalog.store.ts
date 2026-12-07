import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, from, of, switchMap } from 'rxjs';
import { DTT_STUDIO_CONFIG, getSqlMetadataEndpoint, loadDefaultSqlMetadata } from 'dtt-studio/config';
import { DatasetStore } from './dtt-dataset.store';
import { DttDataRow } from './dtt.model';

export interface DttSqlColumnMeta {
  name: string;
  sqlType: string;
  kind: 'string' | 'number';
  primaryKey?: boolean;
  foreignKey?: string;
}

export interface DttSqlTableMeta {
  name: string;
  schema: string;
  datasetId?: string;
  defaultAlias: string;
  description?: string;
  columns: DttSqlColumnMeta[];
  rows?: DttDataRow[];
  isVirtual?: boolean;
}

export interface DttSqlJoinCondition {
  fromColumn: string;
  toColumn: string;
}

export interface DttSqlJoinMeta {
  fromTable: string;
  toTable: string;
  joinType: 'INNER JOIN' | 'LEFT JOIN' | 'RIGHT JOIN';
  conditions: DttSqlJoinCondition[];
  description?: string;
}

export interface DttSqlPresetQuery {
  label: string;
  sql: string;
}

export interface DttSqlFunctionMeta {
  name: string;
  signature: string;
  description: string;
}

export type DttSqlDialect = 'postgres' | 'snowflake' | 'impala' | 'spark' | 'oracle' | string;

export interface DttSqlDialectMeta {
  label: string;
  keywords: string[];
  functions: DttSqlFunctionMeta[];
}

export interface DttSqlDatabaseMeta {
  id: string;
  name: string;
  label: string;
  engine: string;
  dialect: DttSqlDialect;
  defaultSchema: string;
  tables: DttSqlTableMeta[];
  joins: DttSqlJoinMeta[];
  presetQueries: DttSqlPresetQuery[];
}

export interface DttSqlMetadataCatalog {
  databases: DttSqlDatabaseMeta[];
  sqlKeywords: string[];
  sqlFunctions: DttSqlFunctionMeta[];
  dialectMeta?: Record<string, DttSqlDialectMeta>;
}

const EMPTY_CATALOG: DttSqlMetadataCatalog = {
  databases: [],
  sqlKeywords: [],
  sqlFunctions: [],
};

@Injectable({ providedIn: 'root' })
export class DttSqlCatalogStore {
  private readonly http = inject(HttpClient);
  private readonly datasetStore = inject(DatasetStore);
  private readonly config = inject(DTT_STUDIO_CONFIG);

  private readonly _metadata = signal<DttSqlMetadataCatalog>(
    (this.config.sqlMetadata as DttSqlMetadataCatalog | undefined) ?? EMPTY_CATALOG
  );
  private readonly _activeDatabaseId = signal<string>(
    (this.config.sqlMetadata as DttSqlMetadataCatalog | undefined)?.databases[0]?.id ?? ''
  );
  private readonly _isLoading = signal(false);

  readonly isLoading = this._isLoading.asReadonly();
  readonly activeDatabaseId = this._activeDatabaseId.asReadonly();

  readonly virtualTables = computed<DttSqlTableMeta[]>(() =>
    this.datasetStore
      .datasets()
      .filter((d) => d.kind === 'virtual')
      .map((d, idx) => ({
        name: d.name,
        schema: 'virtual',
        datasetId: d.id,
        defaultAlias: `v${idx + 1}`,
        description: `Virtual Dataset (${d.rows.length} rows)`,
        isVirtual: true,
        columns: d.columns.map((c) => ({
          name: c.name,
          sqlType: c.type === 'number' ? 'DECIMAL(12,2)' : 'VARCHAR(64)',
          kind: c.type,
        })),
      }))
  );

  readonly databases = computed<DttSqlDatabaseMeta[]>(() => {
    const base = this._metadata().databases;
    const virtuals = this.virtualTables();
    if (!virtuals.length || !base.length) return base;
    return base.map((db, idx) =>
      idx === 0 ? { ...db, tables: [...db.tables, ...virtuals] } : db
    );
  });

  readonly activeDatabase = computed<DttSqlDatabaseMeta | null>(() => {
    const list = this.databases();
    return list.find((d) => d.id === this._activeDatabaseId()) ?? list[0] ?? null;
  });

  readonly activeDialect = computed<DttSqlDialect>(
    () => this.activeDatabase()?.dialect ?? 'postgres'
  );
  readonly activeDialectMeta = computed<DttSqlDialectMeta | null>(() => {
    const dialect = this.activeDialect();
    return this._metadata().dialectMeta?.[dialect] ?? null;
  });

  readonly sqlKeywords = computed(() => {
    const base = this._metadata().sqlKeywords;
    const extra = this.activeDialectMeta()?.keywords ?? [];
    return Array.from(new Set([...base, ...extra]));
  });

  readonly sqlFunctions = computed(() => {
    const base = this._metadata().sqlFunctions;
    const extra = this.activeDialectMeta()?.functions ?? [];
    const merged = [...extra, ...base];
    const seen = new Set<string>();
    return merged.filter((fn) => {
      if (seen.has(fn.name)) return false;
      seen.add(fn.name);
      return true;
    });
  });

  constructor() {
    this.refreshFromBackend();
  }

  refreshFromBackend(): void {
    this._isLoading.set(true);
    this.http
      .get<DttSqlMetadataCatalog>(getSqlMetadataEndpoint(this.config))
      .pipe(
        catchError(() =>
          from(loadDefaultSqlMetadata()).pipe(
            switchMap((data) => of(data as DttSqlMetadataCatalog))
          )
        )
      )
      .subscribe((res) => {
        if (res && Array.isArray(res.databases) && res.databases.length) {
          this._metadata.set(res);
          if (!res.databases.some((d) => d.id === this._activeDatabaseId())) {
            this._activeDatabaseId.set(res.databases[0].id);
          }
        }
        this._isLoading.set(false);
      });
  }

  setActiveDatabase(dbId: string): void {
    if (this.databases().some((d) => d.id === dbId)) {
      this._activeDatabaseId.set(dbId);
    }
  }

  resolveTableRef(
    rawRef: string,
    preferredDbName?: string
  ): { database: DttSqlDatabaseMeta; table: DttSqlTableMeta } | null {
    const clean = rawRef.replace(/["`]/g, '').trim();
    const parts = clean.split('.');
    const activeDb = this.activeDatabase();

    if (parts.length >= 2) {
      const first = parts[0].toLowerCase();
      const last = parts[parts.length - 1].toLowerCase();
      const matchedDb = this.databases().find((d) => d.name.toLowerCase() === first);
      if (matchedDb) {
        const tbl = matchedDb.tables.find((t) => t.name.toLowerCase() === last);
        if (tbl) return { database: matchedDb, table: tbl };
      }
      if (activeDb) {
        const tbl = activeDb.tables.find(
          (t) => t.schema.toLowerCase() === first && t.name.toLowerCase() === last
        );
        if (tbl) return { database: activeDb, table: tbl };
      }
    }

    const tblName = parts[parts.length - 1].toLowerCase();
    const prefDb = preferredDbName
      ? this.databases().find((d) => d.name.toLowerCase() === preferredDbName.toLowerCase())
      : activeDb;

    if (prefDb) {
      const tbl = prefDb.tables.find((t) => t.name.toLowerCase() === tblName);
      if (tbl) return { database: prefDb, table: tbl };
    }

    for (const db of this.databases()) {
      const tbl = db.tables.find((t) => t.name.toLowerCase() === tblName);
      if (tbl) return { database: db, table: tbl };
    }
    return null;
  }

  getTableRows(table: DttSqlTableMeta): DttDataRow[] {
    if (table.rows) return table.rows;
    if (table.datasetId) {
      return this.datasetStore.getDatasetById(table.datasetId).rows;
    }
    const ds = this.datasetStore.datasets().find((d) => d.name.toLowerCase() === table.name.toLowerCase());
    return ds?.rows ?? [];
  }
}
