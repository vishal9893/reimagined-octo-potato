import { Routes } from '@angular/router';
import { DttDashboardCreateComponent } from './dtt-dashboard-create.component';
import { DttDashboardCreateStore } from './dtt-dashboard-create.store';

export const DTT_DASHBOARD_CREATE_ROUTES: Routes = [
  {
    path: '',
    providers: [DttDashboardCreateStore],
    component: DttDashboardCreateComponent,
  },
  {
    path: ':id',
    providers: [DttDashboardCreateStore],
    component: DttDashboardCreateComponent,
  },
];
