import { Routes } from '@angular/router';
import { DttPublishDashboardComponent } from './dtt-publish-dashboard.component';

export const PUBLISH_ROUTES: Routes = [
  { path: '', component: DttPublishDashboardComponent },
  { path: ':id', component: DttPublishDashboardComponent },
];
