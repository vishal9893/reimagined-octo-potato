import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('dtt-studio/routes').then((m) => m.DTT_STUDIO_ROUTES),
  },
  { path: '**', redirectTo: '' },
];
