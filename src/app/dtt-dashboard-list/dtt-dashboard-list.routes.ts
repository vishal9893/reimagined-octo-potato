import { Routes } from '@angular/router';
import { DttDashboardListComponent } from './dtt-dashboard-list.component';
import { DttDashboardListStore } from './dtt-dashboard-list.store';

export const DTT_DASHBOARD_LIST_ROUTES: Routes = [
  {
    path: '',
    providers: [DttDashboardListStore],
    component: DttDashboardListComponent,
  },
];

