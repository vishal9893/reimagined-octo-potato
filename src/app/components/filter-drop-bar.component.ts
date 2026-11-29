import { CdkDrag, CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { Component, inject } from '@angular/core';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import { DragPayload } from './widget-palette.component';

@Component({
  selector: 'app-filter-drop-bar',
  standalone: true,
  imports: [DragDropModule],
  template: `
    <section
      class="filter-bar"
      cdkDropList
      [cdkDropListData]="'FILTER_DROP_ZONE'"
      [cdkDropListEnterPredicate]="acceptsFilterChip"
      (cdkDropListDropped)="onFilterDrop($event)"
    >
      <div class="controls">
        <span class="label">Filters (Drop chips here):</span>

        <select [value]="store.filters().dateRange" (change)="onSelect('dateRange', $event)">
          <option value="all">All Time</option>
          <option value="90d">Last 90 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="7d">Last 7 Days</option>
        </select>

        <select [value]="store.filters().region" (change)="onSelect('region', $event)">
          <option value="all">All Regions</option>
          <option value="North">North</option>
          <option value="South">South</option>
          <option value="East">East</option>
          <option value="West">West</option>
        </select>

        <select [value]="store.filters().category" (change)="onSelect('category', $event)">
          <option value="all">All Categories</option>
          <option value="SaaS">SaaS</option>
          <option value="Cloud">Cloud</option>
          <option value="Services">Services</option>
          <option value="Hardware">Hardware</option>
        </select>

        <input
          type="text"
          class="search"
          [value]="store.filters().search"
          placeholder="Search month, region..."
          (input)="onSearch($event)"
        />
      </div>

      <div class="active-chips">
        @if (store.filters().dateRange !== 'all') {
          <button class="chip" (click)="store.updateFilter('dateRange', 'all')">
            Range: {{ store.filters().dateRange }} &times;
          </button>
        }
        @if (store.filters().region !== 'all') {
          <button class="chip" (click)="store.updateFilter('region', 'all')">
            Region: {{ store.filters().region }} &times;
          </button>
        }
        @if (store.filters().category !== 'all') {
          <button class="chip" (click)="store.updateFilter('category', 'all')">
            Category: {{ store.filters().category }} &times;
          </button>
        }
        <span class="count">{{ store.filteredRecords().length }} records matched</span>
        <button class="reset" (click)="store.resetFilters()">Reset</button>
      </div>
    </section>
  `,
  styles: `
    .filter-bar {
      background: #ffffff;
      border: 2px dashed #bfdbfe;
      border-radius: 10px;
      padding: 10px 14px;
      margin-bottom: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .label { font-size: 0.82rem; font-weight: 700; color: #1e40af; }
    select, .search {
      padding: 6px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.84rem;
      background: #f8fafc;
    }
    .active-chips {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .chip {
      padding: 3px 10px;
      border-radius: 999px;
      border: 1px solid #93c5fd;
      background: #dbeafe;
      color: #1e40af;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }
    .count { font-size: 0.78rem; color: #64748b; margin-left: auto; }
    .reset {
      font-size: 0.78rem;
      padding: 4px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #fff;
      cursor: pointer;
    }
  `,
})
export class FilterDropBarComponent {
  readonly store = inject(BiDashboardStore);

  acceptsFilterChip = (drag: CdkDrag<DragPayload>) =>
    drag.data?.source === 'palette-filter';

  onFilterDrop(event: CdkDragDrop<string, string, DragPayload>) {
    const payload = event.item.data;
    if (payload.source === 'palette-filter') {
      this.store.updateFilter(payload.filterKey, payload.filterValue as never);
    }
  }

  onSelect(key: 'dateRange' | 'region' | 'category', event: Event) {
    const val = (event.target as HTMLSelectElement).value;
    this.store.updateFilter(key, val as never);
  }

  onSearch(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.store.updateFilter('search', val);
  }
}
