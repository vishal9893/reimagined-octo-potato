import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { catchError, finalize, of } from 'rxjs';
import { generateId } from '../dtt-core/dtt-utils/dtt-id-generator.util';
import { DTT_API_ENDPOINTS, DTT_STORAGE_KEYS } from './dtt-storage.config';
import { DttPaletteBlock, LayoutNodeJson } from './dtt.model';

export interface DttSavedSectionTemplate {
  id: string;
  name: string;
  description: string;
  rowCount: number;
  widgetCount: number;
  savedAt: string;
  template: LayoutNodeJson;
}

function countSectionStats(node: LayoutNodeJson): { rows: number; widgets: number } {
  let rows = 0;
  let widgets = 0;
  const walk = (n: LayoutNodeJson) => {
    if (n.type === 'row') rows++;
    if (n.type === 'chart' || n.type === 'grid') widgets++;
    for (const child of n.widgets ?? []) {
      walk(child);
    }
  };
  walk(node);
  return { rows, widgets };
}

@Injectable({ providedIn: 'root' })
export class DttSectionLibraryStore {
  private readonly http = inject(HttpClient);
  private readonly _sectionTemplates = signal<DttPaletteBlock[]>([]);
  private readonly _savedSections = signal<DttSavedSectionTemplate[]>(this.loadInitial());
  private readonly _isLoading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly sectionTemplates = this._sectionTemplates.asReadonly();
  readonly savedSections = this._savedSections.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly error = this._error.asReadonly();

  constructor() {
    this.loadSectionsFromApi();
  }

  loadSectionsFromApi(): void {
    this._isLoading.set(true);
    this._error.set(null);

    this.http
      .get<{ templates: DttPaletteBlock[]; saved?: DttSavedSectionTemplate[] }>(DTT_API_ENDPOINTS.sections)
      .pipe(
        catchError(() => {
          this._error.set('Failed to load sections from API.');
          return of(null);
        }),
        finalize(() => this._isLoading.set(false))
      )
      .subscribe((res) => {
        if (!res) return;
        if (Array.isArray(res.templates)) {
          this._sectionTemplates.set(res.templates);
        }
        if (Array.isArray(res.saved) && this._savedSections().length === 0) {
          this._savedSections.set(res.saved);
        }
      });
  }

  saveSection(
    name: string,
    sectionJson: LayoutNodeJson,
    description?: string
  ): DttSavedSectionTemplate {
    const cloned = structuredClone(sectionJson);
    const headerNode = cloned.widgets?.find((w) => w.type === 'header');
    const cleanName =
      name.trim() ||
      headerNode?.value?.trim() ||
      String(cloned.layoutProps?.label ?? '').trim() ||
      `Saved Section ${this._savedSections().length + 1}`;

    if (headerNode) {
      headerNode.value = cleanName;
    }
    cloned.layoutProps = { ...(cloned.layoutProps ?? {}), label: cleanName };

    const stats = countSectionStats(cloned);
    const cleanDesc =
      description?.trim() ||
      `${stats.rows} row${stats.rows === 1 ? '' : 's'} · ${stats.widgets} widget${stats.widgets === 1 ? '' : 's'}`;

    const entry: DttSavedSectionTemplate = {
      id: generateId('sec-tpl'),
      name: cleanName,
      description: cleanDesc,
      rowCount: stats.rows,
      widgetCount: stats.widgets,
      savedAt: new Date().toLocaleTimeString(),
      template: cloned,
    };

    this._savedSections.update((list) => [entry, ...list]);
    this.persist();
    return entry;
  }

  deleteSavedSection(id: string): void {
    this._savedSections.update((list) => list.filter((s) => s.id !== id));
    this.persist();
  }

  private loadInitial(): DttSavedSectionTemplate[] {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(DTT_STORAGE_KEYS.savedSections);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as DttSavedSectionTemplate[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private persist(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        DTT_STORAGE_KEYS.savedSections,
        JSON.stringify(this._savedSections())
      );
    }
  }
}
