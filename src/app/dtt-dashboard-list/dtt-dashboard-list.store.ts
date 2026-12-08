import { Injectable, computed, inject, signal } from '@angular/core';
import { DttDashboardCatalogStore, DashboardCatalogEntry } from '../dtt-store/dtt-catalog.store';

export type DttDashboardSortKey = 'recent' | 'title' | 'tabs';

@Injectable()
export class DttDashboardListStore {
  private readonly catalog = inject(DttDashboardCatalogStore);

  readonly searchQuery = signal('');
  readonly sortBy = signal<DttDashboardSortKey>('recent');

  readonly allDashboards = this.catalog.entries;
  readonly totalCount = computed(() => this.catalog.entries().length);

  readonly dashboards = computed<DashboardCatalogEntry[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const sort = this.sortBy();
    let list = this.catalog.entries();

    if (q) {
      list = list.filter(
        (d) => d.title.toLowerCase().includes(q) || d.id.toLowerCase().includes(q)
      );
    }

    if (sort === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sort === 'tabs') {
      return [...list].sort(
        (a, b) => (b.payload.sections?.length ?? 0) - (a.payload.sections?.length ?? 0)
      );
    }
    return list;
  });

  cloneDashboard(id: string): DashboardCatalogEntry | null {
    return this.catalog.cloneDashboard(id);
  }

  deleteDashboard(id: string, title?: string): boolean {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Delete dashboard "${title || id}"? This action cannot be undone.`)
    ) {
      return false;
    }
    this.catalog.deleteDashboard(id);
    return true;
  }

  resetSearch(): void {
    this.searchQuery.set('');
  }
}

