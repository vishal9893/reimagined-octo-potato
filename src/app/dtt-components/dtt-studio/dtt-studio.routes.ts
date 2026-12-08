import { Routes } from '@angular/router';
import { DttStudioComponent } from './dtt-studio.component';

export const DTT_STUDIO_ROUTES: Routes = [
  { path: '', redirectTo: '/dashboards', pathMatch: 'full' },
  { path: ':id', component: DttStudioComponent },
];
