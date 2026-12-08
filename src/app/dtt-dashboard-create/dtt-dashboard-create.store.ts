import { Injectable, inject, signal } from '@angular/core';
import { DttDashboardStore } from '../dtt-store/dtt-dashboard.store';
import { DEFAULT_FILTERS } from '../dtt-store/dtt-filter.store';
import { DEFAULT_SECTIONS } from '../dtt-store/dtt-sample-data';

@Injectable()
export class DttDashboardCreateStore {
  readonly dashboardStore = inject(DttDashboardStore);

  readonly explicitId = signal<string | undefined>(undefined);

  initBlankDraft(explicitId?: string): string {
    const cleanId = explicitId?.trim() || undefined;
    this.explicitId.set(cleanId);
    this.dashboardStore.activeModule.set('dashboards');
    return this.dashboardStore.startDraftDashboard(undefined, cleanId);
  }

  loadSampleCharts(): void {
    this.dashboardStore.loadSectionsWithHistory(structuredClone(DEFAULT_SECTIONS), {
      ...DEFAULT_FILTERS,
    });
    this.dashboardStore.isEditMode.set(true);
    this.dashboardStore.isFilterPanelOpen.set(true);
  }

  saveDraft(): void {
    this.dashboardStore.saveNow();
  }
}
