import { Component, inject, output } from '@angular/core';
import { BiDashboardStore } from '../../store/bi-dashboard.store';

@Component({
  selector: 'app-layout-toolbar',
  standalone: true,
  templateUrl: './layout-toolbar.component.html',
  styleUrl: './layout-toolbar.component.scss',
})
export class LayoutToolbarComponent {
  readonly store = inject(BiDashboardStore);
  readonly toggleJson = output<void>();
  readonly saveClicked = output<void>();
}
