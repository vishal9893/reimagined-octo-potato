import { Component, inject } from '@angular/core';
import { BiDashboardStore } from '../../store/bi-dashboard.store';

@Component({
  selector: 'app-datasets-view',
  standalone: true,
  templateUrl: './datasets-view.component.html',
  styleUrl: './datasets-view.component.scss',
})
export class DatasetsViewComponent {
  readonly store = inject(BiDashboardStore);
}
