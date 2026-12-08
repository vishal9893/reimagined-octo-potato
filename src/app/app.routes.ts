import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/studio/dtt-studio/dtt-studio.component').then((m) => m.DttStudioComponent),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/studio/dtt-studio/dtt-studio.component').then((m) => m.DttStudioComponent),
  },
  {
    path: 'dashboard/:id',
    loadComponent: () =>
      import('./features/studio/dtt-studio/dtt-studio.component').then((m) => m.DttStudioComponent),
  },
  {
    path: 'publish',
    loadChildren: () =>
      import('./features/publish/dtt-publish.routes').then((m) => m.PUBLISH_ROUTES),
  },
  { path: '**', redirectTo: '' },
];
