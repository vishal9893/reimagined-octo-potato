import { Routes } from '@angular/router';
import { PublishDashboardComponent } from './dtt-publish-dashboard.component';

export const DTT_PUBLISH_ROUTES: Routes = [
  { path: '', component: PublishDashboardComponent },
  { path: ':id', component: PublishDashboardComponent },
];

export const PUBLISH_ROUTES = DTT_PUBLISH_ROUTES;
