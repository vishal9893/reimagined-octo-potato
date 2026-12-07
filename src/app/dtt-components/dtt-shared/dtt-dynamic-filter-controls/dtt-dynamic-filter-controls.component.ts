import { Component, input, output } from '@angular/core';
import { DTT_FILTER_DEFINITIONS, DttFilterState } from '../../../dtt-core/dtt-registries/dtt-filter.registry';

@Component({
  selector: 'dtt-dynamic-filter-controls',
  standalone: true,
  templateUrl: './dtt-dynamic-filter-controls.component.html',
  styleUrl: './dtt-dynamic-filter-controls.component.scss',
})
export class DttDynamicFilterControlsComponent {
  readonly definitions = DTT_FILTER_DEFINITIONS;
  readonly filters = input.required<DttFilterState>();
  readonly layout = input<'vertical' | 'horizontal'>('vertical');
  readonly showReset = input(false);

  readonly filterChange = output<{ key: keyof DttFilterState; value: string | number }>();
  readonly resetClicked = output<void>();

  onControlChange(key: keyof DttFilterState, controlType: string, event: Event) {
    const raw = (event.target as HTMLInputElement | HTMLSelectElement).value;
    const value = controlType === 'number-select' ? Number(raw) : raw;
    this.filterChange.emit({ key, value: Number.isNaN(value) ? 0 : value });
  }
}
