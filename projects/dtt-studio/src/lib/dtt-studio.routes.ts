import { Routes } from '@angular/router';

/**
 * Drop-in lazy routes for plugging DTT Studio & Publish into any host app:
 * `{ path: 'bi', loadChildren: () => import('dtt-studio').then(m => m.DTT_STUDIO_ROUTES) }`
 */
export const DTT_STUDIO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./dtt-components/dtt-studio/dtt-studio.component').then((m) => m.StudioComponent),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./dtt-components/dtt-studio/dtt-studio.component').then((m) => m.StudioComponent),
  },
  {
    path: 'dashboard/:id',
    loadComponent: () =>
      import('./dtt-components/dtt-studio/dtt-studio.component').then((m) => m.StudioComponent),
  },
  {
    path: 'publish',
    loadChildren: () =>
      import('./dtt-publish/dtt-publish.routes').then((m) => m.DTT_PUBLISH_ROUTES),
  },
];
