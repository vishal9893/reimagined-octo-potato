import { Component, input, output } from '@angular/core';
import { BI_FILTER_DEFINITIONS, BiFilterState } from '../../../core/registries/filter.registry';

@Component({
  selector: 'app-dynamic-filter-controls',
  standalone: true,
  templateUrl: './dynamic-filter-controls.component.html',
  styleUrl: './dynamic-filter-controls.component.scss',
})
export class DynamicFilterControlsComponent {
  readonly definitions = BI_FILTER_DEFINITIONS;
  readonly filters = input.required<BiFilterState>();
  readonly layout = input<'vertical' | 'horizontal'>('vertical');
  readonly showReset = input(false);

  readonly filterChange = output<{ key: keyof BiFilterState; value: string | number }>();
  readonly resetClicked = output<void>();

  onControlChange(key: keyof BiFilterState, controlType: string, event: Event) {
    const raw = (event.target as HTMLInputElement | HTMLSelectElement).value;
    const value = controlType === 'number-select' ? Number(raw) : raw;
    this.filterChange.emit({ key, value: Number.isNaN(value) ? 0 : value });
  }
}
