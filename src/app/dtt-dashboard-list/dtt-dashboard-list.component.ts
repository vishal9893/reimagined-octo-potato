import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DttThemeStore } from '../dtt-store/dtt-theme.store';
import { DttDashboardListStore, DttDashboardSortKey } from './dtt-dashboard-list.store';

@Component({
  selector: 'dtt-dashboard-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dtt-dashboard-list.component.html',
  styleUrl: './dtt-dashboard-list.component.scss',
})
export class DttDashboardListComponent {
  readonly listStore = inject(DttDashboardListStore);
  readonly themeStore = inject(DttThemeStore);

  onSortChange(event: Event): void {
    this.listStore.sortBy.set((event.target as HTMLSelectElement).value as DttDashboardSortKey);
  }
}

