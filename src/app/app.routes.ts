import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dashboards',
  },
  {
    path: 'dashboards',
    loadChildren: () =>
      import('./dtt-dashboard-list/dtt-dashboard-list.routes').then(
        (m) => m.DTT_DASHBOARD_LIST_ROUTES
      ),
  },
  {
    path: 'create',
    loadChildren: () =>
      import('./dtt-dashboard-create/dtt-dashboard-create.routes').then(
        (m) => m.DTT_DASHBOARD_CREATE_ROUTES
      ),
  },
  {
    path: 'dashboard',
    loadChildren: () =>
      import('./dtt-components/dtt-studio/dtt-studio.routes').then((m) => m.DTT_STUDIO_ROUTES),
  },
  {
    path: 'publish',
    loadChildren: () =>
      import('./dtt-publish/dtt-publish.routes').then((m) => m.PUBLISH_ROUTES),
  },
  { path: '**', redirectTo: 'dashboards' },
];
