import { Routes } from '@angular/router';
import { PublishDashboardComponent } from './dtt-publish-dashboard.component';

export const PUBLISH_ROUTES: Routes = [
  { path: '', component: PublishDashboardComponent },
  { path: ':id', component: PublishDashboardComponent },
];
