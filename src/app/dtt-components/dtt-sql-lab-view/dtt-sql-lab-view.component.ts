import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import {
  DttSqlSuggestion,
  DttSqlSuggestionResult,
  executeSqlQuery,
  extractTableBindings,
  getSqlSuggestions,
} from '../../dtt-core/dtt-utils/dtt-sql-engine.util';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import { DttSqlCatalogStore, DttSqlJoinMeta, DttSqlTableMeta } from '../../dtt-store/dtt-sql-catalog.store';

@Component({
  selector: 'dtt-sql-lab-view',
  standalone: true,
  templateUrl: './dtt-sql-lab-view.component.html',
  styleUrl: './dtt-sql-lab-view.component.scss',
})
export class DttSqlLabViewComponent {
  readonly store = inject(DttDashboardStore);
  readonly sqlCatalog = inject(DttSqlCatalogStore);

  private readonly editorRef = viewChild<ElementRef<HTMLTextAreaElement>>('sqlEditor');

  readonly sql = signal(
    this.sqlCatalog.activeDatabase()?.presetQueries[0]?.sql ??
      'SELECT s.region, SUM(s.revenue) AS total_revenue, SUM(s.orders) AS total_orders\nFROM sales_records s\nGROUP BY s.region\nORDER BY total_revenue DESC'
  );
  readonly schemaSearch = signal('');
  readonly collapsedTables = signal<Record<string, boolean>>({});
  readonly results = signal<Record<string, string | number>[]>([]);
  readonly resultCols = signal<string[]>([]);
  readonly statusMsg = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  // Autocomplete popover state
  readonly suggestionState = signal<DttSqlSuggestionResult | null>(null);
  readonly isSuggestOpen = signal(false);
  readonly activeSuggestIdx = signal(0);
  readonly popupTop = signal(42);
  readonly popupLeft = signal(16);

  readonly filteredTables = computed(() => {
    const db = this.sqlCatalog.activeDatabase();
    if (!db) return [];
    const q = this.schemaSearch().trim().toLowerCase();
    if (!q) return db.tables;
    return db.tables.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.columns.some((c) => c.name.toLowerCase().includes(q))
    );
  });

  readonly detectedAliases = computed(() =>
    extractTableBindings(this.sql(), this.sqlCatalog, this.sqlCatalog.activeDatabase()?.name)
  );

  onDatabaseChange(event: Event): void {
    const dbId = (event.target as HTMLSelectElement).value;
    this.sqlCatalog.setActiveDatabase(dbId);
    const firstPreset = this.sqlCatalog.activeDatabase()?.presetQueries[0];
    if (firstPreset) {
      this.sql.set(firstPreset.sql);
      this.results.set([]);
      this.resultCols.set([]);
      this.statusMsg.set(null);
      this.errorMsg.set(null);
    }
    this.closeSuggestions();
  }

  toggleTable(tableName: string): void {
    this.collapsedTables.update((m) => ({ ...m, [tableName]: !m[tableName] }));
  }

  loadPreset(presetSql: string): void {
    this.sql.set(presetSql);
    this.closeSuggestions();
    this.runQuery();
  }

  onSqlInput(event: Event): void {
    const el = event.target as HTMLTextAreaElement;
    this.sql.set(el.value);
    this.refreshSuggestions(el, false);
  }

  onEditorClick(): void {
    const el = this.editorRef()?.nativeElement;
    if (el && this.isSuggestOpen()) {
      this.refreshSuggestions(el, true);
    }
  }

  onEditorKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      this.closeSuggestions();
      this.runQuery();
      return;
    }

    if (event.ctrlKey && event.code === 'Space') {
      event.preventDefault();
      const el = event.target as HTMLTextAreaElement;
      this.refreshSuggestions(el, true);
      return;
    }

    const state = this.suggestionState();
    const list = state?.items ?? [];
    if (!this.isSuggestOpen() || !list.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeSuggestIdx.update((i) => (i + 1) % list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeSuggestIdx.update((i) => (i - 1 + list.length) % list.length);
    } else if (event.key === 'Tab' || event.key === 'Enter') {
      event.preventDefault();
      const chosen = list[this.activeSuggestIdx()] ?? list[0];
      if (chosen) this.applySuggestion(chosen);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.closeSuggestions();
    }
  }

  triggerManualSuggestions(): void {
    const el = this.editorRef()?.nativeElement;
    if (!el) return;
    el.focus();
    this.refreshSuggestions(el, true);
  }

  applySuggestion(item: DttSqlSuggestion): void {
    const el = this.editorRef()?.nativeElement;
    const state = this.suggestionState();
    if (!el || !state) return;

    const current = this.sql();
    const next =
      current.slice(0, state.replaceStart) +
      item.insertText +
      current.slice(state.replaceEnd);
    const nextCursor = state.replaceStart + item.insertText.length;

    this.sql.set(next);
    queueMicrotask(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
      if (item.insertText.endsWith('.')) {
        this.refreshSuggestions(el, true);
      } else {
        this.closeSuggestions();
      }
    });
  }

  insertSnippetAtCursor(snippet: string): void {
    const el = this.editorRef()?.nativeElement;
    const current = this.sql();
    if (!el) {
      this.sql.set(`${current}\n${snippet}`);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = current.slice(0, start) + snippet + current.slice(end);
    const nextPos = start + snippet.length;
    this.sql.set(next);
    queueMicrotask(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
      if (snippet.endsWith('.')) {
        this.refreshSuggestions(el, true);
      }
    });
  }

  insertTableSnippet(tbl: DttSqlTableMeta): void {
    const hasFrom = /\bFROM\b/i.test(this.sql());
    const snippet = hasFrom ? `${tbl.name} ${tbl.defaultAlias}` : `\nFROM ${tbl.name} ${tbl.defaultAlias}`;
    this.insertSnippetAtCursor(snippet);
  }

  insertColumnSnippet(tbl: DttSqlTableMeta, colName: string): void {
    const binding = this.detectedAliases().find(
      (b) => b.tableName.toLowerCase() === tbl.name.toLowerCase()
    );
    const qualifier = binding ? binding.alias : tbl.defaultAlias;
    this.insertSnippetAtCursor(`${qualifier}.${colName}`);
  }

  insertJoinSnippet(join: DttSqlJoinMeta): void {
    const bindings = this.detectedAliases();
    const fromBound = bindings.find((b) => b.tableName.toLowerCase() === join.fromTable.toLowerCase());
    const toTbl = this.sqlCatalog
      .activeDatabase()
      ?.tables.find((t) => t.name.toLowerCase() === join.toTable.toLowerCase());
    const leftAlias = fromBound?.alias ?? join.fromTable.slice(0, 1);
    const rightAlias = toTbl?.defaultAlias ?? join.toTable.slice(0, 1);
    const onExpr = join.conditions
      .map((c) => `${leftAlias}.${c.fromColumn} = ${rightAlias}.${c.toColumn}`)
      .join(' AND ');
    this.insertSnippetAtCursor(`\n${join.joinType} ${join.toTable} ${rightAlias} ON ${onExpr}`);
  }

  closeSuggestions(): void {
    this.isSuggestOpen.set(false);
  }

  runQuery(): void {
    const res = executeSqlQuery(this.sql(), this.sqlCatalog);
    this.results.set(res.rows);
    this.resultCols.set(res.columns);
    this.statusMsg.set(res.statusMsg);
    this.errorMsg.set(res.errorMsg);
  }

  saveDataset(): void {
    const rows = this.results();
    if (!rows.length) return;
    this.store.saveVirtualDataset(
      `query_result_${this.store.datasets().length}`,
      this.sql(),
      rows
    );
    this.statusMsg.set('Saved as Virtual Dataset! Now available in SQL Lab & Datasets.');
  }

  private refreshSuggestions(el: HTMLTextAreaElement, forceOpen: boolean): void {
    const cursor = el.selectionStart ?? el.value.length;
    const before = el.value.slice(0, cursor);
    const triggerCharMatch = /(?:[a-zA-Z_][\w.]*|\b(?:FROM|JOIN|ON|USE)\s+)$/i.test(before);

    if (!forceOpen && !triggerCharMatch) {
      this.closeSuggestions();
      return;
    }

    const res = getSqlSuggestions(el.value, cursor, this.sqlCatalog);
    if (!res.items.length) {
      this.closeSuggestions();
      return;
    }

    this.suggestionState.set(res);
    this.activeSuggestIdx.set(0);
    this.updatePopupCoords(el, cursor);
    this.isSuggestOpen.set(true);
  }

  private updatePopupCoords(el: HTMLTextAreaElement, cursor: number): void {
    const lines = el.value.slice(0, cursor).split('\n');
    const rowIdx = lines.length - 1;
    const colIdx = lines[rowIdx].length;
    const lineHeight = 20;
    const charWidth = 7.8;
    const top = Math.min(el.offsetHeight - 4, 14 + (rowIdx + 1) * lineHeight - el.scrollTop);
    const left = Math.min(Math.max(12, 12 + colIdx * charWidth - el.scrollLeft), Math.max(12, el.clientWidth - 360));
    this.popupTop.set(Math.max(24, top));
    this.popupLeft.set(left);
  }
}
