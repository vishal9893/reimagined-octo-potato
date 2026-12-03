import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/studio/studio.component').then((m) => m.StudioComponent),
  },
  {
    path: 'publish',
    loadChildren: () =>
      import('./publish/publish.routes').then((m) => m.PUBLISH_ROUTES),
  },
  { path: '**', redirectTo: '' },
];
