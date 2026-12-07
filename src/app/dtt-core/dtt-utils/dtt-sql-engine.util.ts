import {
  DttSqlCatalogStore,
  DttSqlColumnMeta,
  DttSqlDatabaseMeta,
  DttSqlTableMeta,
} from '../../dtt-store/dtt-sql-catalog.store';
import { DttDataRow } from '../../dtt-store/dtt.model';

export type DttSqlSuggestionKind =
  | 'database'
  | 'table'
  | 'column'
  | 'alias'
  | 'join'
  | 'function'
  | 'keyword';

export interface DttSqlSuggestion {
  kind: DttSqlSuggestionKind;
  badge: string;
  label: string;
  insertText: string;
  detail: string;
}

export interface DttSqlSuggestionResult {
  replaceStart: number;
  replaceEnd: number;
  contextLabel: string;
  items: DttSqlSuggestion[];
}

export interface SqlTableBinding {
  alias: string;
  tableName: string;
  databaseName: string;
  table: DttSqlTableMeta;
}

export interface SqlExecutionResult {
  rows: DttDataRow[];
  columns: string[];
  statusMsg: string | null;
  errorMsg: string | null;
}

const RESERVED_AFTER_TABLE = new Set([
  'WHERE',
  'INNER',
  'LEFT',
  'RIGHT',
  'FULL',
  'CROSS',
  'JOIN',
  'ON',
  'GROUP',
  'ORDER',
  'HAVING',
  'LIMIT',
  'FETCH',
  'UNION',
  'SET',
  'VALUES',
]);

function stripIdentQuotes(token: string): string {
  return token.replace(/[`"]/g, '').trim();
}

export function extractTableBindings(
  sql: string,
  catalog: DttSqlCatalogStore,
  preferredDbName?: string
): SqlTableBinding[] {
  const bindings: SqlTableBinding[] = [];
  const regex =
    /\b(?:FROM|JOIN)\s+([`"]?[a-zA-Z_][\w.`"]*[`"]?)(?:\s+(?:AS\s+)?([`"]?[a-zA-Z_]\w*[`"]?))?/gi;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(sql)) !== null) {
    const rawRef = stripIdentQuotes(match[1]);
    const candidateAlias = match[2] ? stripIdentQuotes(match[2]) : undefined;
    const resolved = catalog.resolveTableRef(rawRef, preferredDbName);
    if (!resolved) continue;

    const alias =
      candidateAlias && !RESERVED_AFTER_TABLE.has(candidateAlias.toUpperCase())
        ? candidateAlias
        : resolved.table.name;

    if (!bindings.some((b) => b.alias.toLowerCase() === alias.toLowerCase())) {
      bindings.push({
        alias,
        tableName: resolved.table.name,
        databaseName: resolved.database.name,
        table: resolved.table,
      });
    }
  }
  return bindings;
}

function buildSmartJoinExpression(
  left: SqlTableBinding,
  rightAlias: string,
  rightTableName: string,
  db: DttSqlDatabaseMeta | null
): string | null {
  if (!db) return null;
  const rel = db.joins.find(
    (j) =>
      (j.fromTable.toLowerCase() === left.tableName.toLowerCase() &&
        j.toTable.toLowerCase() === rightTableName.toLowerCase()) ||
      (j.toTable.toLowerCase() === left.tableName.toLowerCase() &&
        j.fromTable.toLowerCase() === rightTableName.toLowerCase())
  );
  if (!rel) return null;

  const forward = rel.fromTable.toLowerCase() === left.tableName.toLowerCase();
  return rel.conditions
    .map((c) =>
      forward
        ? `${left.alias}.${c.fromColumn} = ${rightAlias}.${c.toColumn}`
        : `${left.alias}.${c.toColumn} = ${rightAlias}.${c.fromColumn}`
    )
    .join(' AND ');
}

function formatColDetail(tableLabel: string, col: DttSqlColumnMeta): string {
  const keys = [col.primaryKey ? 'PK' : '', col.foreignKey ? `FK→${col.foreignKey}` : '']
    .filter(Boolean)
    .join(' · ');
  return keys ? `${col.sqlType} · ${keys} · ${tableLabel}` : `${col.sqlType} · ${tableLabel}`;
}

export function getSqlSuggestions(
  sql: string,
  cursorPos: number,
  catalog: DttSqlCatalogStore
): DttSqlSuggestionResult {
  const before = sql.slice(0, cursorPos);
  const tokenMatch = before.match(/([`"]?[a-zA-Z_][\w.`"]*)$/);
  const rawToken = tokenMatch?.[1] ?? '';
  const fullToken = stripIdentQuotes(rawToken);
  const replaceStart = cursorPos - rawToken.length;
  const replaceEnd = cursorPos;

  const activeDb = catalog.activeDatabase();
  const allDbs = catalog.databases();
  const bindings = extractTableBindings(sql, catalog, activeDb?.name);
  const items: DttSqlSuggestion[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: DttSqlSuggestion) => {
    const dedupeKey = `${item.kind}:${item.insertText.toLowerCase()}`;
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      items.push(item);
    }
  };

  // 1. Qualified dot completion: <alias>.col | <table>.col | <db>.table | <db>.<table>.col
  if (fullToken.includes('.')) {
    const rawParts = rawToken.split('.');
    const rawPartial = rawParts.pop() ?? '';
    const parts = rawParts.map(stripIdentQuotes);
    const partial = stripIdentQuotes(rawPartial).toLowerCase();
    const prefix = parts.join('.');
    const dotReplaceStart = cursorPos - rawPartial.length;

    // 1a. Alias match (e.g. `s.`)
    const aliasMatch = bindings.find((b) => b.alias.toLowerCase() === prefix.toLowerCase());
    if (aliasMatch) {
      for (const col of aliasMatch.table.columns) {
        if (col.name.toLowerCase().includes(partial)) {
          pushUnique({
            kind: 'column',
            badge: 'COL',
            label: `${aliasMatch.alias}.${col.name}`,
            insertText: col.name,
            detail: formatColDetail(aliasMatch.tableName, col),
          });
        }
      }
      return {
        replaceStart: dotReplaceStart,
        replaceEnd,
        contextLabel: `Attributes of ${aliasMatch.tableName} (${aliasMatch.alias})`,
        items,
      };
    }

    // 1b. Qualified table match (e.g. `sales_records.` or `analytics_prod.sales_records.`)
    const tableRef = catalog.resolveTableRef(prefix, activeDb?.name);
    if (tableRef) {
      for (const col of tableRef.table.columns) {
        if (col.name.toLowerCase().includes(partial)) {
          pushUnique({
            kind: 'column',
            badge: 'COL',
            label: `${tableRef.table.name}.${col.name}`,
            insertText: col.name,
            detail: formatColDetail(tableRef.table.name, col),
          });
        }
      }
      return {
        replaceStart: dotReplaceStart,
        replaceEnd,
        contextLabel: `Attributes of ${tableRef.database.name}.${tableRef.table.name}`,
        items,
      };
    }

    // 1c. Database match (e.g. `analytics_prod.`)
    const dbMatch = allDbs.find((d) => d.name.toLowerCase() === prefix.toLowerCase());
    if (dbMatch) {
      for (const tbl of dbMatch.tables) {
        if (tbl.name.toLowerCase().includes(partial)) {
          pushUnique({
            kind: 'table',
            badge: 'TBL',
            label: `${dbMatch.name}.${tbl.name}`,
            insertText: `${tbl.name} ${tbl.defaultAlias}`,
            detail: `${tbl.columns.length} cols · alias "${tbl.defaultAlias}" · ${tbl.description ?? ''}`,
          });
        }
      }
      return {
        replaceStart: dotReplaceStart,
        replaceEnd,
        contextLabel: `Tables in ${dbMatch.name}`,
        items,
      };
    }
  }

  // Determine SQL keyword context immediately preceding the current token
  const preceding = before.slice(0, replaceStart).trimEnd();
  const q = fullToken.toLowerCase();

  // 2. USE <database>
  if (/\bUSE$/i.test(preceding)) {
    for (const db of allDbs) {
      if (db.name.toLowerCase().includes(q)) {
        pushUnique({
          kind: 'database',
          badge: 'DB',
          label: db.name,
          insertText: db.name,
          detail: `${db.label} (${db.engine})`,
        });
      }
    }
    return { replaceStart, replaceEnd, contextLabel: 'Databases', items };
  }

  // 3. JOIN <table + smart ON condition>
  if (/\bJOIN$/i.test(preceding)) {
    if (activeDb) {
      // Smart joins connected to already-bound tables first
      for (const b of bindings) {
        for (const tbl of activeDb.tables) {
          if (tbl.name.toLowerCase() === b.tableName.toLowerCase()) continue;
          const expr = buildSmartJoinExpression(b, tbl.defaultAlias, tbl.name, activeDb);
          if (expr && tbl.name.toLowerCase().includes(q)) {
            pushUnique({
              kind: 'join',
              badge: 'JOIN',
              label: `${tbl.name} ${tbl.defaultAlias} ON ${expr}`,
              insertText: `${tbl.name} ${tbl.defaultAlias} ON ${expr}`,
              detail: `Smart join with ${b.tableName} (${b.alias})`,
            });
          }
        }
      }
      for (const tbl of activeDb.tables) {
        if (tbl.name.toLowerCase().includes(q)) {
          pushUnique({
            kind: 'table',
            badge: 'TBL',
            label: `${tbl.name} (${tbl.defaultAlias})`,
            insertText: `${tbl.name} ${tbl.defaultAlias}`,
            detail: `${tbl.columns.length} cols · ${tbl.description ?? activeDb.name}`,
          });
        }
      }
    }
    for (const db of allDbs) {
      if (db.name.toLowerCase().includes(q)) {
        pushUnique({
          kind: 'database',
          badge: 'DB',
          label: db.name,
          insertText: `${db.name}.`,
          detail: `${db.label} — type "." for tables`,
        });
      }
    }
    return { replaceStart, replaceEnd, contextLabel: 'Join Targets & Relationships', items };
  }

  // 4. FROM <table> or <db>.<table>
  if (/\bFROM$/i.test(preceding)) {
    if (activeDb) {
      for (const tbl of activeDb.tables) {
        if (tbl.name.toLowerCase().includes(q)) {
          pushUnique({
            kind: 'table',
            badge: 'TBL',
            label: `${tbl.name} (${tbl.defaultAlias})`,
            insertText: `${tbl.name} ${tbl.defaultAlias}`,
            detail: `${tbl.schema} · ${tbl.columns.length} cols · ${tbl.description ?? ''}`,
          });
        }
      }
    }
    for (const db of allDbs) {
      for (const tbl of db.tables) {
        const qualified = `${db.name}.${tbl.name}`;
        if (db.id !== activeDb?.id && qualified.toLowerCase().includes(q)) {
          pushUnique({
            kind: 'table',
            badge: 'TBL',
            label: qualified,
            insertText: `${qualified} ${tbl.defaultAlias}`,
            detail: `${db.label} (${db.engine})`,
          });
        }
      }
      if (db.name.toLowerCase().includes(q)) {
        pushUnique({
          kind: 'database',
          badge: 'DB',
          label: db.name,
          insertText: `${db.name}.`,
          detail: `${db.label} (${db.engine})`,
        });
      }
    }
    return { replaceStart, replaceEnd, contextLabel: 'Databases & Tables', items };
  }

  // 5. ON <join condition>
  if (/\bON$/i.test(preceding)) {
    for (let i = 0; i < bindings.length; i++) {
      for (let j = i + 1; j < bindings.length; j++) {
        const expr = buildSmartJoinExpression(
          bindings[i],
          bindings[j].alias,
          bindings[j].tableName,
          activeDb
        );
        if (expr && expr.toLowerCase().includes(q)) {
          pushUnique({
            kind: 'join',
            badge: 'JOIN',
            label: expr,
            insertText: expr,
            detail: `Relationship: ${bindings[i].tableName} ↔ ${bindings[j].tableName}`,
          });
        }
      }
    }
    for (const b of bindings) {
      for (const col of b.table.columns) {
        const qual = `${b.alias}.${col.name}`;
        if (qual.toLowerCase().includes(q)) {
          pushUnique({
            kind: 'column',
            badge: 'COL',
            label: qual,
            insertText: qual,
            detail: formatColDetail(b.tableName, col),
          });
        }
      }
    }
    return { replaceStart, replaceEnd, contextLabel: 'Join ON Conditions', items };
  }

  // 6. General clause (SELECT / WHERE / GROUP BY / ORDER BY / etc.)
  for (const b of bindings) {
    if (b.alias.toLowerCase().includes(q) || b.tableName.toLowerCase().includes(q)) {
      pushUnique({
        kind: 'alias',
        badge: 'ALIAS',
        label: `${b.alias} → ${b.tableName}`,
        insertText: `${b.alias}.`,
        detail: `${b.databaseName}.${b.tableName} (${b.table.columns.length} cols)`,
      });
    }
  }

  if (bindings.length) {
    for (const b of bindings) {
      for (const col of b.table.columns) {
        const qual = b.alias !== b.tableName ? `${b.alias}.${col.name}` : col.name;
        if (qual.toLowerCase().includes(q) || col.name.toLowerCase().includes(q)) {
          pushUnique({
            kind: 'column',
            badge: 'COL',
            label: qual,
            insertText: qual,
            detail: formatColDetail(b.tableName, col),
          });
        }
      }
    }
  } else if (activeDb) {
    for (const tbl of activeDb.tables) {
      for (const col of tbl.columns) {
        if (col.name.toLowerCase().includes(q)) {
          pushUnique({
            kind: 'column',
            badge: 'COL',
            label: col.name,
            insertText: col.name,
            detail: formatColDetail(tbl.name, col),
          });
        }
      }
    }
  }

  for (const fn of catalog.sqlFunctions()) {
    if (fn.name.toLowerCase().includes(q) || fn.signature.toLowerCase().includes(q)) {
      pushUnique({
        kind: 'function',
        badge: 'FN',
        label: fn.signature,
        insertText: fn.signature.includes('(') ? `${fn.name}(` : fn.name,
        detail: fn.description,
      });
    }
  }

  for (const db of allDbs) {
    if (db.name.toLowerCase().includes(q)) {
      pushUnique({
        kind: 'database',
        badge: 'DB',
        label: db.name,
        insertText: db.name,
        detail: `${db.label} (${db.engine})`,
      });
    }
  }

  for (const kw of catalog.sqlKeywords()) {
    if (kw.toLowerCase().includes(q)) {
      pushUnique({
        kind: 'keyword',
        badge: 'KW',
        label: kw,
        insertText: `${kw} `,
        detail: 'SQL Keyword',
      });
    }
  }

  return {
    replaceStart,
    replaceEnd,
    contextLabel: bindings.length
      ? `Context: ${bindings.map((b) => `${b.alias} (${b.tableName})`).join(', ')}`
      : `Database: ${activeDb?.name ?? 'none'}`,
    items: items.slice(0, 28),
  };
}

// --- Lightweight In-Memory SQL Runner (supports FROM, JOIN, aliases, WHERE, GROUP BY, ORDER BY, LIMIT) ---

type ScopedRow = Record<string, string | number>;

function readField(row: ScopedRow, expr: string): string | number | undefined {
  const clean = expr.trim().replace(/["`]/g, '');
  if (clean in row) return row[clean];
  const bare = clean.includes('.') ? clean.split('.').pop()! : clean;
  if (bare in row) return row[bare];
  return undefined;
}

function prefixRow(row: DttDataRow, alias: string, tableName: string): ScopedRow {
  const out: ScopedRow = {};
  for (const [k, v] of Object.entries(row)) {
    out[`${alias}.${k}`] = v;
    out[`${tableName}.${k}`] = v;
    if (!(k in out)) out[k] = v;
  }
  return out;
}

function evaluateCondition(row: ScopedRow, cond: string): boolean {
  const likeMatch = cond.match(/^([a-zA-Z_][\w.]*)\s+LIKE\s+'([^']*)'$/i);
  if (likeMatch) {
    const val = String(readField(row, likeMatch[1]) ?? '').toLowerCase();
    const pattern = likeMatch[2].toLowerCase().replace(/%/g, '.*');
    return new RegExp(`^${pattern}$`).test(val);
  }

  const cmpMatch = cond.match(/^([a-zA-Z_][\w.]*)\s*(=|!=|<>|>=|<=|>|<)\s*(.+)$/);
  if (!cmpMatch) return true;
  const [, lhsExpr, op, rhsRaw] = cmpMatch;
  const lhsVal = readField(row, lhsExpr);
  const trimmedRhs = rhsRaw.trim();
  const isQuoted =
    (trimmedRhs.startsWith("'") && trimmedRhs.endsWith("'")) ||
    (trimmedRhs.startsWith('"') && trimmedRhs.endsWith('"'));

  const rhsVal: string | number = isQuoted
    ? trimmedRhs.slice(1, -1)
    : !Number.isNaN(Number(trimmedRhs))
      ? Number(trimmedRhs)
      : (readField(row, trimmedRhs) ?? trimmedRhs);

  if (lhsVal === undefined) return false;
  switch (op) {
    case '=':
      return String(lhsVal).toLowerCase() === String(rhsVal).toLowerCase();
    case '!=':
    case '<>':
      return String(lhsVal).toLowerCase() !== String(rhsVal).toLowerCase();
    case '>':
      return Number(lhsVal) > Number(rhsVal);
    case '>=':
      return Number(lhsVal) >= Number(rhsVal);
    case '<':
      return Number(lhsVal) < Number(rhsVal);
    case '<=':
      return Number(lhsVal) <= Number(rhsVal);
    default:
      return true;
  }
}

interface SelectItem {
  raw: string;
  outName: string;
  aggFn?: 'SUM' | 'AVG' | 'COUNT' | 'MIN' | 'MAX' | 'NDV';
  fallbackFn?: { argExpr: string; fallbackVal: string | number };
  argExpr: string;
}

function parseScalarLiteral(raw: string): string | number {
  const t = raw.trim();
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
    return t.slice(1, -1);
  }
  const num = Number(t);
  return !Number.isNaN(num) && t !== '' ? num : t;
}

function splitTopLevelSelect(selectClause: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of selectClause) {
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseSelectItems(selectClause: string): SelectItem[] {
  if (selectClause.trim() === '*') return [];
  return splitTopLevelSelect(selectClause).map((trimmed) => {
    const asMatch = trimmed.match(/^(.+?)\s+AS\s+([`"]?[a-zA-Z_]\w*[`"]?)$/i);
    const expr = (asMatch ? asMatch[1] : trimmed).trim();
    const aggMatch = expr.match(/^(SUM|AVG|COUNT|MIN|MAX|NDV)\s*\(\s*([^)]+)\s*\)$/i);
    const nullCoalesceMatch = expr.match(/^(?:NVL|IFNULL|COALESCE)\s*\(\s*([^,]+?)\s*,\s*([^)]+?)\s*\)$/i);
    const argRaw = aggMatch
      ? aggMatch[2].trim()
      : nullCoalesceMatch
        ? nullCoalesceMatch[1].trim()
        : expr;
    const cleanArg = stripIdentQuotes(argRaw);
    const defaultCol = aggMatch
      ? `${aggMatch[1].toLowerCase()}_${cleanArg.replace(/[*]/g, 'all').split('.').pop()}`
      : (cleanArg.split('.').pop() ?? cleanArg);

    return {
      raw: trimmed,
      outName: asMatch ? stripIdentQuotes(asMatch[2]) : defaultCol,
      aggFn: aggMatch ? (aggMatch[1].toUpperCase() as SelectItem['aggFn']) : undefined,
      fallbackFn: nullCoalesceMatch
        ? { argExpr: cleanArg, fallbackVal: parseScalarLiteral(nullCoalesceMatch[2]) }
        : undefined,
      argExpr: cleanArg,
    };
  });
}

function executeMetadataUtilityQuery(
  workingSql: string,
  catalog: DttSqlCatalogStore,
  preferredDb?: string
): SqlExecutionResult | null {
  if (/^SHOW\s+DATABASES$/i.test(workingSql)) {
    const rows: DttDataRow[] = catalog.databases().map((db) => ({
      database_name: db.name,
      engine: db.engine,
      dialect: db.dialect,
      default_schema: db.defaultSchema,
      tables: db.tables.length,
    }));
    return {
      rows,
      columns: ['database_name', 'engine', 'dialect', 'default_schema', 'tables'],
      errorMsg: null,
      statusMsg: `Listed ${rows.length} configured databases.`,
    };
  }

  const showTablesMatch = workingSql.match(/^SHOW\s+TABLES(?:\s+(?:IN|FROM)\s+([`"]?[a-zA-Z_]\w*[`"]?))?$/i);
  if (showTablesMatch) {
    const targetName = showTablesMatch[1] ? stripIdentQuotes(showTablesMatch[1]) : preferredDb;
    const db =
      catalog.databases().find((d) => d.name.toLowerCase() === (targetName ?? '').toLowerCase()) ??
      catalog.activeDatabase();
    if (!db) {
      return { rows: [], columns: [], statusMsg: null, errorMsg: 'No database selected.' };
    }
    const rows: DttDataRow[] = db.tables.map((t) => ({
      database: db.name,
      schema: t.schema,
      table_name: t.name,
      default_alias: t.defaultAlias,
      columns: t.columns.length,
      kind: t.isVirtual ? 'virtual' : db.dialect,
    }));
    return {
      rows,
      columns: ['database', 'schema', 'table_name', 'default_alias', 'columns', 'kind'],
      errorMsg: null,
      statusMsg: `Listed ${rows.length} tables in ${db.name} (${db.engine}).`,
    };
  }

  const descMatch = workingSql.match(
    /^(?:DESCRIBE|DESC)(?:\s+FORMATTED)?\s+([`"]?[a-zA-Z_][\w.`"]*[`"]?)$/i
  );
  if (descMatch) {
    const ref = stripIdentQuotes(descMatch[1]);
    const resolved = catalog.resolveTableRef(ref, preferredDb);
    if (!resolved) {
      return { rows: [], columns: [], statusMsg: null, errorMsg: `Table "${ref}" not found.` };
    }
    const rows: DttDataRow[] = resolved.table.columns.map((c) => ({
      column_name: c.name,
      sql_type: c.sqlType,
      kind: c.kind,
      primary_key: c.primaryKey ? 'YES' : 'NO',
      foreign_key: c.foreignKey ?? '-',
    }));
    return {
      rows,
      columns: ['column_name', 'sql_type', 'kind', 'primary_key', 'foreign_key'],
      errorMsg: null,
      statusMsg: `Described ${resolved.database.name}.${resolved.table.name} (${rows.length} columns).`,
    };
  }

  return null;
}

export function executeSqlQuery(rawSql: string, catalog: DttSqlCatalogStore): SqlExecutionResult {
  const cleanedSql = rawSql.trim().replace(/;+\s*$/, '');
  if (!cleanedSql) {
    return { rows: [], columns: [], statusMsg: null, errorMsg: 'Enter a SQL query to run.' };
  }

  let preferredDb = catalog.activeDatabase()?.name;
  let workingSql = cleanedSql;
  const useMatch = workingSql.match(/^USE\s+([`"]?[a-zA-Z_]\w*[`"]?)\s*;\s*(.*)$/is);
  if (useMatch) {
    preferredDb = stripIdentQuotes(useMatch[1]);
    workingSql = useMatch[2].trim();
  }

  const utilityRes = executeMetadataUtilityQuery(workingSql, catalog, preferredDb);
  if (utilityRes) return utilityRes;

  // Oracle DUAL support (`SELECT SYSDATE, USER, ... FROM DUAL`)
  if (/\bFROM\s+DUAL\b/i.test(workingSql)) {
    const selMatch = workingSql.match(/\bSELECT\s+(.+?)\s+\bFROM\s+DUAL\b/is);
    const items = parseSelectItems(selMatch?.[1] ?? 'SYSDATE AS CURRENT_DATE');
    const row: DttDataRow = {};
    const activeDb = catalog.activeDatabase();
    for (const item of items) {
      const upper = item.argExpr.toUpperCase();
      if (upper === 'SYSDATE' || upper === 'CURRENT_TIMESTAMP') {
        row[item.outName] = new Date().toISOString().slice(0, 19).replace('T', ' ');
      } else if (upper === 'USER') {
        row[item.outName] = activeDb?.defaultSchema ?? 'ERP';
      } else if (item.fallbackFn) {
        row[item.outName] = item.fallbackFn.fallbackVal;
      } else {
        row[item.outName] = parseScalarLiteral(item.argExpr);
      }
    }
    return {
      rows: [row],
      columns: Object.keys(row),
      errorMsg: null,
      statusMsg: `Executed Oracle DUAL query (${activeDb?.engine ?? 'Oracle'}).`,
    };
  }

  const fromMatch = workingSql.match(
    /\bFROM\s+([`"]?[a-zA-Z_][\w.`"]*[`"]?)(?:\s+(?:AS\s+)?([`"]?[a-zA-Z_]\w*[`"]?))?/i
  );
  if (!fromMatch) {
    return { rows: [], columns: [], statusMsg: null, errorMsg: 'Missing FROM <table> clause.' };
  }

  const baseResolved = catalog.resolveTableRef(stripIdentQuotes(fromMatch[1]), preferredDb);
  if (!baseResolved) {
    return {
      rows: [],
      columns: [],
      statusMsg: null,
      errorMsg: `Table "${fromMatch[1]}" not found in database metadata.`,
    };
  }

  const rawAliasCandidate = fromMatch[2] ? stripIdentQuotes(fromMatch[2]) : undefined;
  const baseAlias =
    rawAliasCandidate && !RESERVED_AFTER_TABLE.has(rawAliasCandidate.toUpperCase())
      ? rawAliasCandidate
      : baseResolved.table.name;

  let datasetRows: ScopedRow[] = catalog
    .getTableRows(baseResolved.table)
    .map((r) => prefixRow(r, baseAlias, baseResolved.table.name));

  // Execute any JOIN clauses
  const joinedNames: string[] = [baseResolved.table.name];
  const joinRegex =
    /\b(INNER|LEFT|RIGHT)?\s*JOIN\s+([`"]?[a-zA-Z_][\w.`"]*[`"]?)(?:\s+(?:AS\s+)?([`"]?[a-zA-Z_]\w*[`"]?))?\s+ON\s+(.+?)(?=\s+\b(?:INNER|LEFT|RIGHT|JOIN|WHERE|GROUP|ORDER|LIMIT|FETCH)\b|$)/gis;

  let joinMatch: RegExpExecArray | null;
  while ((joinMatch = joinRegex.exec(workingSql)) !== null) {
    const joinKind = (joinMatch[1] || 'INNER').toUpperCase();
    const targetRef = stripIdentQuotes(joinMatch[2]);
    const targetAliasCandidate = joinMatch[3] ? stripIdentQuotes(joinMatch[3]) : undefined;
    const onClause = joinMatch[4].trim();

    const targetResolved = catalog.resolveTableRef(targetRef, preferredDb);
    if (!targetResolved) {
      return {
        rows: [],
        columns: [],
        statusMsg: null,
        errorMsg: `Joined table "${targetRef}" not found.`,
      };
    }

    const targetAlias =
      targetAliasCandidate && !RESERVED_AFTER_TABLE.has(targetAliasCandidate.toUpperCase())
        ? targetAliasCandidate
        : targetResolved.table.name;

    const rightRows = catalog
      .getTableRows(targetResolved.table)
      .map((r) => prefixRow(r, targetAlias, targetResolved.table.name));
    joinedNames.push(targetResolved.table.name);

    const onPairs = onClause
      .split(/\s+AND\s+/i)
      .map((part) => part.match(/^\s*([`"]?[a-zA-Z_][\w.`"]*[`"]?)\s*=\s*([`"]?[a-zA-Z_][\w.`"]*[`"]?)\s*$/))
      .filter((m): m is RegExpMatchArray => m !== null);

    const nextRows: ScopedRow[] = [];
    for (const lRow of datasetRows) {
      let matched = false;
      for (const rRow of rightRows) {
        const combined: ScopedRow = { ...rRow, ...lRow };
        const isOk =
          onPairs.length === 0 ||
          onPairs.every(([, expr1, expr2]) => {
            const c1 = stripIdentQuotes(expr1);
            const c2 = stripIdentQuotes(expr2);
            const v1 = readField(lRow, c1) ?? readField(rRow, c1);
            const v2 = readField(rRow, c2) ?? readField(lRow, c2);
            return v1 !== undefined && v2 !== undefined && String(v1) === String(v2);
          });
        if (isOk) {
          matched = true;
          nextRows.push(combined);
        }
      }
      if (!matched && joinKind === 'LEFT') {
        nextRows.push({ ...lRow });
      }
    }
    datasetRows = nextRows;
  }

  // WHERE filter (including Oracle ROWNUM <= N)
  let rownumLimit: number | null = null;
  const whereMatch = workingSql.match(
    /\bWHERE\s+(.+?)(?=\s+\b(?:GROUP\s+BY|ORDER\s+BY|LIMIT|FETCH)\b|$)/is
  );
  if (whereMatch) {
    const conditions = whereMatch[1].split(/\s+AND\s+/i).map((c) => c.trim());
    const nonRownum: string[] = [];
    for (const cond of conditions) {
      const rnMatch = cond.match(/^ROWNUM\s*<=\s*(\d+)$/i);
      if (rnMatch) {
        rownumLimit = Number(rnMatch[1]);
      } else {
        nonRownum.push(cond);
      }
    }
    if (nonRownum.length) {
      datasetRows = datasetRows.filter((row) => nonRownum.every((c) => evaluateCondition(row, c)));
    }
    if (rownumLimit !== null) {
      datasetRows = datasetRows.slice(0, rownumLimit);
    }
  }

  // SELECT parsing
  const selectMatch = workingSql.match(/\bSELECT\s+(DISTINCT\s+)?(.+?)\s+\bFROM\b/is);
  const isDistinct = !!selectMatch?.[1];
  const selectClause = selectMatch?.[2] ?? '*';
  const selectItems = parseSelectItems(selectClause);
  const hasAgg = selectItems.some((s) => !!s.aggFn);

  // GROUP BY
  const groupMatch = workingSql.match(/\bGROUP\s+BY\s+(.+?)(?=\s+\b(?:ORDER\s+BY|LIMIT|FETCH)\b|$)/is);
  let outputRows: DttDataRow[] = [];

  if (groupMatch || hasAgg) {
    const groupExprs = groupMatch
      ? groupMatch[1].split(',').map((g) => stripIdentQuotes(g)).filter(Boolean)
      : [];
    const groups = new Map<string, ScopedRow[]>();

    for (const row of datasetRows) {
      const key = groupExprs.map((g) => String(readField(row, g) ?? 'Unknown')).join('||');
      const bucket = groups.get(key) ?? [];
      bucket.push(row);
      groups.set(key, bucket);
    }

    for (const bucket of groups.values()) {
      const firstRow = bucket[0];
      const outRow: DttDataRow = {};
      if (selectItems.length) {
        for (const item of selectItems) {
          if (!item.aggFn) {
            const rawVal = readField(firstRow, item.argExpr);
            outRow[item.outName] =
              item.fallbackFn && (rawVal === undefined || rawVal === '')
                ? item.fallbackFn.fallbackVal
                : (rawVal ?? '');
          } else if (item.aggFn === 'NDV') {
            const distinctVals = new Set(
              bucket.map((r) => String(readField(r, item.argExpr) ?? ''))
            );
            outRow[item.outName] = distinctVals.size;
          } else {
            const vals = bucket
              .map((r) => (item.argExpr === '*' ? 1 : Number(readField(r, item.argExpr) ?? 0)))
              .filter((n) => !Number.isNaN(n));
            if (item.aggFn === 'COUNT') {
              outRow[item.outName] = bucket.length;
            } else if (item.aggFn === 'SUM') {
              outRow[item.outName] = Math.round(vals.reduce((s, n) => s + n, 0) * 100) / 100;
            } else if (item.aggFn === 'AVG') {
              const avg = vals.length ? vals.reduce((s, n) => s + n, 0) / vals.length : 0;
              outRow[item.outName] = Math.round(avg * 100) / 100;
            } else if (item.aggFn === 'MIN') {
              outRow[item.outName] = vals.length ? Math.min(...vals) : 0;
            } else if (item.aggFn === 'MAX') {
              outRow[item.outName] = vals.length ? Math.max(...vals) : 0;
            }
          }
        }
      } else {
        for (const g of groupExprs) {
          const colName = g.split('.').pop() ?? g;
          outRow[colName] = readField(firstRow, g) ?? '';
        }
        outRow['records'] = bucket.length;
      }
      outputRows.push(outRow);
    }
  } else if (selectItems.length) {
    outputRows = datasetRows.map((row) => {
      const outRow: DttDataRow = {};
      for (const item of selectItems) {
        const rawVal = readField(row, item.argExpr);
        outRow[item.outName] =
          item.fallbackFn && (rawVal === undefined || rawVal === '')
            ? item.fallbackFn.fallbackVal
            : (rawVal ?? '');
      }
      return outRow;
    });
  } else {
    outputRows = datasetRows.map((row) => {
      const outRow: DttDataRow = {};
      for (const [k, v] of Object.entries(row)) {
        if (!k.includes('.')) outRow[k] = v;
      }
      return outRow;
    });
  }

  if (isDistinct && outputRows.length) {
    const seenRows = new Set<string>();
    outputRows = outputRows.filter((r) => {
      const sig = JSON.stringify(r);
      if (seenRows.has(sig)) return false;
      seenRows.add(sig);
      return true;
    });
  }

  // ORDER BY
  const orderMatch = workingSql.match(/\bORDER\s+BY\s+([`"]?[a-zA-Z_][\w.`"]*[`"]?)(?:\s+(ASC|DESC))?/i);
  if (orderMatch) {
    const orderExpr = stripIdentQuotes(orderMatch[1]);
    const orderCol = orderExpr.split('.').pop()!;
    const dir = (orderMatch[2] || 'ASC').toUpperCase();
    outputRows = [...outputRows].sort((a, b) => {
      const av = a[orderCol] ?? a[orderExpr] ?? '';
      const bv = b[orderCol] ?? b[orderExpr] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') {
        return dir === 'DESC' ? bv - av : av - bv;
      }
      return dir === 'DESC'
        ? String(bv).localeCompare(String(av))
        : String(av).localeCompare(String(bv));
    });
  }

  // LIMIT / Oracle FETCH FIRST n ROWS ONLY
  const limitMatch = workingSql.match(/\bLIMIT\s+(\d+)/i);
  const fetchFirstMatch = workingSql.match(/\bFETCH\s+(?:FIRST|NEXT)\s+(\d+)\s+ROWS?\s+ONLY/i);
  const rowCap = limitMatch ? Number(limitMatch[1]) : fetchFirstMatch ? Number(fetchFirstMatch[1]) : null;
  if (rowCap !== null) {
    outputRows = outputRows.slice(0, rowCap);
  }

  const columns = outputRows.length
    ? Object.keys(outputRows[0])
    : selectItems.map((s) => s.outName);

  return {
    rows: outputRows,
    columns,
    errorMsg: null,
    statusMsg: `Returned ${outputRows.length} rows via ${baseResolved.database.engine} (${joinedNames.join(' ⋈ ')}).`,
  };
}
