import { Routes } from '@angular/router';

/**
 * Lightweight lazy routes for `dtt-studio`.
 * Mount with: `{ path: '', loadChildren: () => import('dtt-studio/routes').then(m => m.DTT_STUDIO_ROUTES) }`
 */
export const DTT_STUDIO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('dtt-studio').then((m) => m.StudioComponent),
  },
  {
    path: 'dashboard',
    loadComponent: () => import('dtt-studio').then((m) => m.StudioComponent),
  },
  {
    path: 'dashboard/:id',
    loadComponent: () => import('dtt-studio').then((m) => m.StudioComponent),
  },
  {
    path: 'publish',
    loadChildren: () => import('dtt-studio').then((m) => m.DTT_PUBLISH_ROUTES),
  },
];
