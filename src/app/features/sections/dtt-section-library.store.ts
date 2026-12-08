import { Injectable, signal } from '@angular/core';
import { generateId } from '../../shared/utils/dtt-id-generator.util';
import { DTT_STORAGE_KEYS } from '../../core/models/dtt-storage.config';
import { LayoutNodeJson } from '../../core/models/dtt.model';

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
  private readonly _savedSections = signal<DttSavedSectionTemplate[]>(this.loadInitial());
  readonly savedSections = this._savedSections.asReadonly();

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
