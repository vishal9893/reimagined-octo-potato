import { Component, inject } from '@angular/core';
import { BiDndService, BiDropZoneDirective } from 'bi-dnd';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import { DragPayload } from '../store/bi.model';

@Component({
  selector: 'app-native-filter-panel',
  standalone: true,
  imports: [BiDropZoneDirective],
  template: `
    <aside
      class="filter-panel"
      [class.drop-ready]="dnd.draggingPayload()?.source === 'palette-filter'"
      biDropZone
      [biDropAccept]="isFilterPayload"
      (biDropped)="onFilterDrop($event)"
    >
      <div class="panel-head">
        <h3>Filters</h3>
        <button class="clear-btn" (click)="store.resetFilters()">Clear all</button>
      </div>

      @if (dnd.draggingPayload()?.source === 'palette-filter') {
        <div class="drop-hint">+ Drop Filter Chip Here</div>
      }

      <div class="field">
        <label>Time Range</label>
        <select [value]="store.filters().dateRange" (change)="onSelect('dateRange', $event)">
          <option value="all">All Time</option>
          <option value="90d">Last 90 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="7d">Last 7 Days</option>
        </select>
      </div>

      <div class="field">
        <label>Region</label>
        <select [value]="store.filters().region" (change)="onSelect('region', $event)">
          <option value="all">All Regions</option>
          <option value="North">North</option>
          <option value="South">South</option>
          <option value="East">East</option>
          <option value="West">West</option>
        </select>
      </div>

      <div class="field">
        <label>Category</label>
        <select [value]="store.filters().category" (change)="onSelect('category', $event)">
          <option value="all">All Categories</option>
          <option value="SaaS">SaaS</option>
          <option value="Cloud">Cloud</option>
          <option value="Services">Services</option>
          <option value="Hardware">Hardware</option>
        </select>
      </div>

      <div class="field">
        <label>Search</label>
        <input
          type="text"
          [value]="store.filters().search"
          placeholder="Month, region, category..."
          (input)="onSearch($event)"
        />
      </div>

      <div class="summary">
        <strong>{{ store.filteredRecords().length }}</strong> records matched
      </div>
    </aside>
  `,
  styles: `
    .filter-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    .filter-panel.drop-ready { border: 2px dashed #20a7c9; background: #ecfeff; }
    .filter-panel.bi-drop-over { background: #cffafe; }
    .drop-hint {
      text-align: center;
      font-size: 0.78rem;
      font-weight: 700;
      color: #0e7490;
      padding: 6px;
      border: 1px dashed #20a7c9;
      border-radius: 6px;
      background: #fff;
    }
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 8px;
    }
    h3 { margin: 0; font-size: 0.92rem; color: #0f172a; }
    .clear-btn { border: none; background: transparent; color: #20a7c9; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .field { display: flex; flex-direction: column; gap: 4px; }
    label { font-size: 0.76rem; font-weight: 600; color: #475569; }
    select, input { padding: 7px 9px; border: 1px solid #cbd5e1; border-radius: 5px; font-size: 0.84rem; background: #fff; }
    .summary { margin-top: 4px; padding-top: 8px; border-top: 1px solid #f1f5f9; font-size: 0.78rem; color: #64748b; }
  `,
})
export class NativeFilterPanelComponent {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);

  readonly isFilterPayload = (p: DragPayload) => p.source === 'palette-filter';

  onFilterDrop(payload: DragPayload) {
    if (payload.source === 'palette-filter') {
      this.store.updateFilter(payload.filterKey, payload.filterValue as never);
    }
  }

  onSelect(key: 'dateRange' | 'region' | 'category', event: Event) {
    this.store.updateFilter(key, (event.target as HTMLSelectElement).value as never);
  }

  onSearch(event: Event) {
    this.store.updateFilter('search', (event.target as HTMLInputElement).value);
  }
}
