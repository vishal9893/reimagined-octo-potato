import { Injectable, signal } from '@angular/core';
import { createDefaultFilters } from '../dtt-core/dtt-registries/dtt-filter.registry';
import { LayoutNodeJson, SavedWorkspacePayload } from './dtt.model';
import { DEFAULT_SECTIONS } from './dtt-sample-data';

export interface DashboardCatalogEntry {
  id: string;
  title: string;
  updatedAt: string;
  payload: SavedWorkspacePayload;
}

const CATALOG_KEY = 'angular21_superset_dashboards_v1';
const LEGACY_KEY = 'angular21_superset_sections_v1';

@Injectable({ providedIn: 'root' })
export class DashboardCatalogStore {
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
    const id = explicitId?.trim() || `dash-${crypto.randomUUID().slice(0, 8)}`;

    const sections: LayoutNodeJson[] =
      mode === 'sample'
        ? structuredClone(DEFAULT_SECTIONS)
        : [
            {
              type: 'section',
              id: `section-${crypto.randomUUID().slice(0, 6)}`,
              name: 'section',
              widgets: [
                {
                  type: 'header',
                  id: `header-${crypto.randomUUID().slice(0, 6)}`,
                  name: 'header',
                  value: cleanTitle,
                },
                {
                  type: 'row',
                  id: `row-${crypto.randomUUID().slice(0, 6)}`,
                  name: 'row',
                  widgets: [
                    {
                      type: 'column',
                      id: `col-${crypto.randomUUID().slice(0, 6)}`,
                      name: 'column',
                      layoutProps: { columnWidth: 6 },
                      widgets: [],
                    },
                    {
                      type: 'column',
                      id: `col-${crypto.randomUUID().slice(0, 6)}`,
                      name: 'column',
                      layoutProps: { columnWidth: 6 },
                      widgets: [],
                    },
                  ],
                },
              ],
            },
          ];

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

  deleteDashboard(id: string) {
    this._entries.update((list) => list.filter((e) => e.id !== id));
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

    const rawCatalog = localStorage.getItem(CATALOG_KEY);
    if (rawCatalog) {
      try {
        const parsed = JSON.parse(rawCatalog) as DashboardCatalogEntry[];
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // fallback below
      }
    }

    const legacyRaw = localStorage.getItem(LEGACY_KEY);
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
    localStorage.setItem(CATALOG_KEY, JSON.stringify(seed));
    return seed;
  }

  private persist() {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CATALOG_KEY, JSON.stringify(this._entries()));
    }
  }
}
