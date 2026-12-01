import { Component, inject, output } from '@angular/core';
import { BiDashboardStore } from '../store/bi-dashboard.store';

@Component({
  selector: 'app-layout-toolbar',
  standalone: true,
  template: `
    <header class="superset-header">
      <div class="left">
        <span class="brand">Apache Superset BI</span>

        <nav class="main-nav">
          <button [class.active]="store.activeModule() === 'dashboards'" (click)="store.activeModule.set('dashboards')">
            Dashboards
          </button>
          <button [class.active]="store.activeModule() === 'charts'" (click)="store.activeModule.set('charts')">
            Charts
          </button>
          <button [class.active]="store.activeModule() === 'sqllab'" (click)="store.activeModule.set('sqllab')">
            SQL Lab
          </button>
          <button [class.active]="store.activeModule() === 'datasets'" (click)="store.activeModule.set('datasets')">
            Datasets
          </button>
        </nav>
      </div>

      @if (store.activeModule() === 'dashboards') {
        <div class="right">
          <button class="btn" (click)="store.isFilterPanelOpen.set(!store.isFilterPanelOpen())">
            {{ store.isFilterPanelOpen() ? 'Hide Filters' : 'Filters' }}
          </button>

          @if (store.isEditMode()) {
            <button class="btn" (click)="store.addNode(null, 'row', { label: 'New Row' })">+ Row</button>
            <button class="btn" [disabled]="!store.canUndo()" (click)="store.undo()">Undo</button>
            <button class="btn" [disabled]="!store.canRedo()" (click)="store.redo()">Redo</button>
            <button class="btn" (click)="toggleJson.emit()">JSON</button>
          }

          <button class="btn" title="Reset dashboards to default" (click)="store.resetToDefault()">
            Reset
          </button>

          <button class="btn save-btn" title="Save &amp; show full JSON" (click)="saveClicked.emit()">
            Save
          </button>

          <button
            class="btn mode-btn"
            [class.active]="store.isEditMode()"
            (click)="store.toggleEditMode()"
          >
            {{ store.isEditMode() ? 'Done Editing' : 'Edit Dashboard' }}
          </button>

          @if (store.isSaving()) {
            <span class="badge saving">Saving...</span>
          } @else if (store.lastSavedAt(); as savedAt) {
            <span class="badge saved">Saved {{ savedAt }}</span>
          }
        </div>
      }
    </header>
  `,
  styles: `
    .superset-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      padding: 10px 16px;
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 10px;
    }
    .left, .right { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
    .brand { font-weight: 800; color: #20a7c9; font-size: 1rem; margin-right: 6px; }
    .main-nav { display: flex; gap: 4px; margin-right: 8px; }
    .main-nav button {
      border: none;
      background: transparent;
      padding: 6px 10px;
      font-weight: 600;
      font-size: 0.84rem;
      color: #475569;
      border-bottom: 2px solid transparent;
      cursor: pointer;
    }
    .main-nav button.active { color: #20a7c9; border-bottom-color: #20a7c9; }
    .btn { padding: 6px 10px; border: 1px solid #cbd5e1; background: #fff; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.82rem; }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .save-btn { background: #0f766e; border-color: #0f766e; color: #fff; }
    .mode-btn { border-color: #20a7c9; color: #0e7490; }
    .mode-btn.active { background: #20a7c9; color: #fff; }
    .badge { font-size: 0.76rem; padding: 3px 9px; border-radius: 999px; background: #f1f5f9; }
    .badge.saving { background: #fef3c7; color: #92400e; }
    .badge.saved { background: #dcfce7; color: #166534; }
  `,
})
export class LayoutToolbarComponent {
  readonly store = inject(BiDashboardStore);
  readonly toggleJson = output<void>();
  readonly saveClicked = output<void>();
}
