import { Injectable, signal } from '@angular/core';
import { createDefaultFilters } from '../../features/filters/dtt-filter.registry';
import { generateId } from '../../shared/utils/dtt-id-generator.util';
import { LayoutNodeJson, SavedWorkspacePayload } from '../models/dtt.model';
import { DEFAULT_SECTIONS, createBlankSectionLayout } from '../models/dtt-sample-data';
import { DTT_STORAGE_KEYS } from '../models/dtt-storage.config';

export interface DashboardVersionEntry {
  versionId: string;
  label: string;
  savedAt: string;
  payload: SavedWorkspacePayload;
}

export interface DashboardCatalogEntry {
  id: string;
  title: string;
  updatedAt: string;
  payload: SavedWorkspacePayload;
  versions?: DashboardVersionEntry[];
}

@Injectable({ providedIn: 'root' })
export class DttDashboardCatalogStore {
  private readonly _entries = signal<DashboardCatalogEntry[]>(this.loadInitialCatalog());
  readonly entries = this._entries.asReadonly();

  getById(id: string): DashboardCatalogEntry | null {
    return this._entries().find((e) => e.id === id) ?? null;
  }

  saveDashboard(id: string, payload: SavedWorkspacePayload, title?: string): DashboardCatalogEntry {
    const existing = this.getById(id);
    const resolvedTitle =
      title?.trim() ||
      existing?.title ||
      this.deriveTitle(payload.sections) ||
      `Dashboard ${id}`;

    const updated: DashboardCatalogEntry = {
      id,
      title: resolvedTitle,
      updatedAt: new Date().toLocaleTimeString(),
      payload: structuredClone(payload),
      ...(existing?.versions ? { versions: existing.versions } : {}),
    };

    this._entries.update((list) => {
      const idx = list.findIndex((e) => e.id === id);
      if (idx === -1) return [updated, ...list];
      const next = [...list];
      next[idx] = updated;
      return next;
    });
    this.persist();
    return updated;
  }

  createDashboard(
    title: string,
    mode: 'blank' | 'sample' = 'blank',
    explicitId?: string
  ): DashboardCatalogEntry {
    const cleanTitle = title.trim() || `New Dashboard ${this._entries().length + 1}`;
    const id = explicitId?.trim() || generateId('dash');

    const sections: LayoutNodeJson[] =
      mode === 'sample' ? structuredClone(DEFAULT_SECTIONS) : [createBlankSectionLayout(cleanTitle)];

    const payload: SavedWorkspacePayload = {
      sections,
      filters: createDefaultFilters(),
      colorPalette: 'superset',
    };
    return this.saveDashboard(id, payload, cleanTitle);
  }

  renameDashboard(id: string, title: string) {
    const clean = title.trim();
    if (!clean) return;
    this._entries.update((list) =>
      list.map((e) => (e.id === id ? { ...e, title: clean, updatedAt: new Date().toLocaleTimeString() } : e))
    );
    this.persist();
  }

  cloneDashboard(id: string): DashboardCatalogEntry | null {
    const source = this.getById(id);
    if (!source) return null;
    const reIdTree = (node: LayoutNodeJson): LayoutNodeJson => ({
      ...node,
      id: generateId(node.type),
      ...(node.layoutProps ? { layoutProps: { ...node.layoutProps } } : {}),
      ...(node.widgets ? { widgets: node.widgets.map(reIdTree) } : {}),
    });
    const clonedPayload: SavedWorkspacePayload = {
      ...structuredClone(source.payload),
      sections: (source.payload.sections ?? []).map(reIdTree),
    };
    const nextId = generateId('dash');
    return this.saveDashboard(nextId, clonedPayload, `${source.title} (Copy)`);
  }

  deleteDashboard(id: string) {
    this._entries.update((list) => list.filter((e) => e.id !== id));
    this.persist();
  }

  saveVersion(
    dashId: string,
    payload: SavedWorkspacePayload,
    label?: string
  ): DashboardVersionEntry | null {
    const existing = this.getById(dashId);
    if (!existing) return null;
    const version: DashboardVersionEntry = {
      versionId: generateId('ver', 6),
      label: label?.trim() || `Snapshot ${(existing.versions?.length ?? 0) + 1}`,
      savedAt: new Date().toLocaleTimeString(),
      payload: structuredClone(payload),
    };
    this._entries.update((list) =>
      list.map((e) =>
        e.id === dashId
          ? { ...e, versions: [version, ...(e.versions ?? [])].slice(0, 20) }
          : e
      )
    );
    this.persist();
    return version;
  }

  deleteVersion(dashId: string, versionId: string): void {
    this._entries.update((list) =>
      list.map((e) =>
        e.id === dashId
          ? { ...e, versions: (e.versions ?? []).filter((v) => v.versionId !== versionId) }
          : e
      )
    );
    this.persist();
  }

  private deriveTitle(sections: LayoutNodeJson[]): string | null {
    const first = sections?.[0];
    const header = first?.widgets?.find((w) => w.type === 'header');
    return header?.value ?? first?.layoutProps?.label ?? null;
  }

  private loadInitialCatalog(): DashboardCatalogEntry[] {
    if (typeof localStorage === 'undefined') {
      return [
        {
          id: 'sales-exec',
          title: 'Sales, Marketing & Support Overview',
          updatedAt: 'Default',
          payload: {
            sections: structuredClone(DEFAULT_SECTIONS),
            filters: createDefaultFilters(),
            colorPalette: 'superset',
          },
        },
      ];
    }

    const rawCatalog = localStorage.getItem(DTT_STORAGE_KEYS.catalog);
    if (rawCatalog) {
      try {
        const parsed = JSON.parse(rawCatalog) as DashboardCatalogEntry[];
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // fallback below
      }
    }

    const legacyRaw = localStorage.getItem(DTT_STORAGE_KEYS.sections);
    let initialPayload: SavedWorkspacePayload = {
      sections: structuredClone(DEFAULT_SECTIONS),
      filters: createDefaultFilters(),
      colorPalette: 'superset',
    };
    if (legacyRaw) {
      try {
        const legacy = JSON.parse(legacyRaw) as SavedWorkspacePayload;
        if (legacy && Array.isArray(legacy.sections)) {
          initialPayload = legacy;
        }
      } catch {
        // ignore invalid legacy
      }
    }

    const seed: DashboardCatalogEntry[] = [
      {
        id: 'sales-exec',
        title: 'Sales, Marketing & Support Overview',
        updatedAt: 'Default',
        payload: initialPayload,
      },
    ];
    localStorage.setItem(DTT_STORAGE_KEYS.catalog, JSON.stringify(seed));
    return seed;
  }

  private persist() {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DTT_STORAGE_KEYS.catalog, JSON.stringify(this._entries()));
    }
  }
}
