import { Component, inject } from '@angular/core';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';

@Component({
  selector: 'dtt-datasets-view',
  standalone: true,
  templateUrl: './dtt-datasets-view.component.html',
  styleUrl: './dtt-datasets-view.component.scss',
})
export class DttDatasetsViewComponent {
  readonly store = inject(DttDashboardStore);
}
