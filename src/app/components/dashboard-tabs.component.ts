import { Component, inject, signal } from '@angular/core';
import { BiDndService, BiDropZoneDirective } from '../dnd';
import { DragPayload } from '../store/bi.model';
import { BiDashboardStore } from '../store/bi-dashboard.store';

@Component({
  selector: 'app-dashboard-tabs',
  standalone: true,
  imports: [BiDropZoneDirective],
  template: `
    <div
      class="tabs-bar"
      role="tablist"
      aria-label="Sections"
      [class.sec-drop-ready]="isDraggingSection()"
      biDropZone
      [biDropAccept]="acceptSection"
      (biDropped)="onSectionDrop($event)"
    >
      @for (tab of store.tabs(); track tab.id) {
        <div
          class="tab-item"
          role="tab"
          [attr.aria-selected]="tab.id === store.activeSectionId()"
          [class.active]="tab.id === store.activeSectionId()"
        >
          @if (editingId() === tab.id) {
            <input
              class="rename-input"
              [value]="tab.title"
              (blur)="finishRename(tab.id, $event)"
              (keydown.enter)="finishRename(tab.id, $event)"
              (keydown.escape)="editingId.set(null)"
              autofocus
            />
          } @else {
            <button
              class="tab-label"
              (click)="store.switchSectionTab(tab.id)"
              (dblclick)="startRename(tab.id)"
              title="Click to switch section, double-click to rename header"
            >
              {{ tab.title }}
            </button>
          }

          @if (store.tabs().length > 1) {
            <button
              class="tab-close"
              title="Delete section"
              (click)="store.deleteSectionTab(tab.id)"
            >
              &times;
            </button>
          }
        </div>
      }

      @if (isDraggingSection()) {
        <div class="section-drop-pill">+ Drop Section Tab Here</div>
      }

      <div class="add-tab">
        @if (isAdding()) {
          <input
            class="new-input"
            [value]="newName()"
            placeholder="Section header..."
            (input)="onNewName($event)"
            (keydown.enter)="createTab()"
            (keydown.escape)="isAdding.set(false)"
          />
          <button class="add-confirm" (click)="createTab()">Add</button>
          <button class="add-cancel" (click)="isAdding.set(false)">&times;</button>
        } @else {
          <button class="add-btn" (click)="isAdding.set(true)">+ New Section</button>
        }
      </div>
    </div>
  `,
  styles: `
    .tabs-bar.sec-drop-ready { background: #fffbeb; border-bottom-color: #f59e0b; }
    .tabs-bar.bi-drop-over { background: #fef3c7; }
    .section-drop-pill {
      padding: 6px 12px;
      margin-bottom: 4px;
      border: 2px dashed #f59e0b;
      border-radius: 6px;
      background: #fef3c7;
      color: #92400e;
      font-size: 0.78rem;
      font-weight: 700;
    }
    .tabs-bar {
      display: flex;
      align-items: flex-end;
      gap: 4px;
      padding: 0 16px;
      border-bottom: 2px solid #e2e8f0;
      margin-bottom: 14px;
      overflow-x: auto;
    }
    .tab-item {
      display: flex;
      align-items: center;
      background: #e2e8f0;
      border: 1px solid #cbd5e1;
      border-bottom: none;
      border-radius: 8px 8px 0 0;
      margin-bottom: -2px;
      transition: background 0.15s ease;
    }
    .tab-item.active {
      background: #ffffff;
      border-color: #cbd5e1;
      border-top: 3px solid #20a7c9;
      border-bottom: 2px solid #ffffff;
    }
    .tab-label {
      border: none;
      background: transparent;
      padding: 9px 14px;
      font-size: 0.86rem;
      font-weight: 600;
      color: #475569;
      cursor: pointer;
      white-space: nowrap;
    }
    .tab-item.active .tab-label { color: #0f172a; }
    .tab-close {
      border: none;
      background: transparent;
      padding: 6px 10px 6px 2px;
      cursor: pointer;
      color: #94a3b8;
      font-size: 1rem;
      line-height: 1;
    }
    .tab-close:hover { color: #dc2626; }
    .rename-input, .new-input {
      margin: 5px 8px;
      padding: 4px 8px;
      border: 1px solid #20a7c9;
      border-radius: 4px;
      font-size: 0.84rem;
      width: 150px;
    }
    .add-tab { display: flex; align-items: center; gap: 4px; padding-bottom: 4px; margin-left: 4px; }
    .add-btn {
      border: 1px dashed #94a3b8;
      background: transparent;
      color: #475569;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .add-btn:hover { border-color: #20a7c9; color: #0e7490; background: #ecfeff; }
    .add-confirm {
      padding: 5px 10px;
      border: none;
      border-radius: 4px;
      background: #20a7c9;
      color: #fff;
      font-weight: 600;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .add-cancel { border: none; background: transparent; color: #64748b; cursor: pointer; font-size: 1rem; }
  `,
})
export class DashboardTabsComponent {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);

  readonly acceptSection = (p: DragPayload) =>
    p.source === 'palette-node' && p.type === 'section';

  isDraggingSection(): boolean {
    const p = this.dnd.draggingPayload();
    return !!p && this.acceptSection(p);
  }

  onSectionDrop(payload: DragPayload) {
    if (payload.source === 'palette-node' && payload.type === 'section') {
      if (payload.template) {
        this.store.addSectionFromTemplate(payload.template);
      } else {
        this.store.createSectionTab(String(payload.layoutProps?.label ?? ''));
      }
    }
  }

  readonly editingId = signal<string | null>(null);
  readonly isAdding = signal(false);
  readonly newName = signal('');

  startRename(id: string) {
    this.store.switchSectionTab(id);
    this.editingId.set(id);
  }

  finishRename(sectionId: string, event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.store.renameSectionTab(sectionId, val);
    this.editingId.set(null);
  }

  onNewName(event: Event) {
    this.newName.set((event.target as HTMLInputElement).value);
  }

  createTab() {
    this.store.createSectionTab(this.newName());
    this.newName.set('');
    this.isAdding.set(false);
  }
}
