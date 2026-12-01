import { Component, inject } from '@angular/core';
import { BiDndService, BiDropZoneDirective } from '../dnd';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import { DragPayload } from '../store/bi.model';

@Component({
  selector: 'app-native-filter-panel',
  standalone: true,
  imports: [BiDropZoneDirective],
  template: `
    <aside class="filter-panel">
      <div class="panel-head">
        <h3>Filters</h3>
        <button class="clear-btn" (click)="store.resetFilters()">Clear all</button>
      </div>

      <!-- 1. DASHBOARD LEVEL FILTERS -->
      <section
        class="level-box"
        [class.drop-ready]="isDraggingFilter()"
        biDropZone
        [biDropAccept]="isFilterPayload"
        (biDropped)="onLevelDrop($event, 'dashboard')"
      >
        <div class="level-title">1. Dashboard Level</div>
        @if (isDraggingFilter()) {
          <div class="drop-hint">+ Drop for Dashboard Filter</div>
        }
        <div class="chips-wrap">
          @for (chip of store.dashboardFilterChips(); track chip.id) {
            <button
              class="chip dash-chip"
              (click)="store.removeScopedFilterChip('dashboard', chip.id)"
              title="Remove dashboard filter"
            >
              {{ chip.label }} &times;
            </button>
          } @empty {
            <span class="none">No dashboard chips</span>
          }
        </div>
      </section>

      <!-- 2. SECTION LEVEL FILTERS -->
      <section
        class="level-box"
        [class.drop-ready]="isDraggingFilter()"
        biDropZone
        [biDropAccept]="isFilterPayload"
        (biDropped)="onLevelDrop($event, 'section')"
      >
        <div class="level-title">2. Section Level</div>
        @if (isDraggingFilter()) {
          <div class="drop-hint">+ Drop for Active Section</div>
        }
        <div class="chips-wrap">
          @for (chip of store.activeSectionFilterChips(); track chip.id) {
            <button
              class="chip sec-chip"
              (click)="store.removeScopedFilterChip('section', chip.id)"
              title="Remove section filter"
            >
              {{ chip.label }} &times;
            </button>
          } @empty {
            <span class="none">No section chips</span>
          }
        </div>
      </section>

      <!-- 3. WIDGET LEVEL FILTERS -->
      <section class="level-box">
        <div class="level-title">3. Widget Level</div>
        @for (entry of store.activeWidgetFiltersList(); track entry.widgetId) {
          <div class="widget-filter-group">
            <div class="widget-name">{{ entry.widgetLabel }}</div>
            <div class="chips-wrap">
              @for (chip of entry.chips; track chip.id) {
                <button
                  class="chip wid-chip"
                  (click)="store.removeScopedFilterChip('widget', chip.id, entry.widgetId)"
                  title="Remove widget filter"
                >
                  {{ chip.label }} &times;
                </button>
              }
            </div>
          </div>
        } @empty {
          <span class="none">Drop filter chip onto any widget card</span>
        }
      </section>

      <!-- Quick Global Controls -->
      <div class="controls">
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
            placeholder="Month, region..."
            (input)="onSearch($event)"
          />
        </div>
      </div>

      <div class="summary">
        <strong>{{ store.filteredRecords().length }}</strong> base records matched
      </div>
    </aside>
  `,
  styles: `
    .filter-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 6px;
    }
    h3 { margin: 0; font-size: 0.92rem; color: #0f172a; }
    .clear-btn { border: none; background: transparent; color: #20a7c9; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .level-box {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px;
      background: #f8fafc;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .level-box.drop-ready { border: 2px dashed #20a7c9; background: #ecfeff; }
    .level-box.bi-drop-over { background: #cffafe; }
    .level-title { font-size: 0.75rem; font-weight: 700; color: #334155; text-transform: uppercase; }
    .drop-hint { font-size: 0.74rem; font-weight: 700; color: #0e7490; text-align: center; padding: 3px; }
    .chips-wrap { display: flex; flex-wrap: wrap; gap: 5px; }
    .chip {
      border: none;
      border-radius: 999px;
      padding: 3px 9px;
      font-size: 0.74rem;
      font-weight: 600;
      cursor: pointer;
    }
    .dash-chip { background: #dbeafe; color: #1e40af; }
    .sec-chip { background: #ede9fe; color: #5b21b6; }
    .wid-chip { background: #dcfce7; color: #166534; }
    .widget-filter-group { padding-top: 4px; border-top: 1px dashed #cbd5e1; }
    .widget-name { font-size: 0.74rem; font-weight: 700; color: #0f172a; margin-bottom: 4px; }
    .none { font-size: 0.74rem; color: #94a3b8; }
    .controls { display: flex; flex-direction: column; gap: 8px; padding-top: 4px; border-top: 1px solid #f1f5f9; }
    .field { display: flex; flex-direction: column; gap: 3px; }
    label { font-size: 0.74rem; font-weight: 600; color: #475569; }
    select, input { padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 5px; font-size: 0.82rem; background: #fff; }
    .summary { padding-top: 6px; border-top: 1px solid #f1f5f9; font-size: 0.76rem; color: #64748b; }
  `,
})
export class NativeFilterPanelComponent {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);

  readonly isFilterPayload = (p: DragPayload) => p.source === 'palette-filter';

  isDraggingFilter(): boolean {
    return this.dnd.draggingPayload()?.source === 'palette-filter';
  }

  onLevelDrop(payload: DragPayload, level: 'dashboard' | 'section') {
    if (payload.source === 'palette-filter') {
      this.store.addScopedFilterChip(level, payload.filterKey, payload.filterValue);
    }
  }

  onSelect(key: 'dateRange' | 'region' | 'category', event: Event) {
    this.store.updateFilter(key, (event.target as HTMLSelectElement).value as never);
  }

  onSearch(event: Event) {
    this.store.updateFilter('search', (event.target as HTMLInputElement).value);
  }
}
