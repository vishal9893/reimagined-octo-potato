import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { Component, inject, signal } from '@angular/core';
import { DttDndService, DttDropZoneDirective } from '../../../core/layout/directives/dtt-index';
import { DttDashboardStore } from '../../../core/workspace/dtt-dashboard.store';
import { DragPayload } from '../../../core/models/dtt.model';

interface DraftTab {
  id: string;
  headerId: string | null;
  title: string;
}

@Component({
  selector: 'dtt-dashboard-tabs',
  standalone: true,
  imports: [DttDropZoneDirective, CdkDropList, CdkDrag, CdkDragHandle],
  templateUrl: './dtt-dashboard-tabs.component.html',
  styleUrl: './dtt-dashboard-tabs.component.scss',
})
export class DttDashboardTabsComponent {
  readonly store = inject(DttDashboardStore);
  readonly dnd = inject(DttDndService<DragPayload>);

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
  readonly showArrangeModal = signal(false);
  readonly draftTabs = signal<DraftTab[]>([]);
  readonly showSaveModal = signal(false);
  readonly saveTargetId = signal<string | null>(null);
  readonly saveSectionName = signal('');
  readonly saveSectionDesc = signal('');
  readonly savedToast = signal<string | null>(null);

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

  confirmDeleteTab(id: string, title: string) {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Delete section tab "${title}"? (You can restore with Ctrl+Z / Undo)`)
    ) {
      return;
    }
    this.store.deleteSectionTab(id);
  }

  openArrangeModal() {
    this.draftTabs.set(this.store.tabs().map((t) => ({ ...t })));
    this.showArrangeModal.set(true);
  }

  closeArrangeModal() {
    this.showArrangeModal.set(false);
  }

  onTabDrop(event: CdkDragDrop<DraftTab[]>) {
    this.draftTabs.update((list) => {
      const next = [...list];
      moveItemInArray(next, event.previousIndex, event.currentIndex);
      return next;
    });
  }

  nudgeTab(index: number, delta: -1 | 1) {
    const target = index + delta;
    this.draftTabs.update((list) => {
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      moveItemInArray(next, index, target);
      return next;
    });
  }

  applyArrangeOrder() {
    this.store.reorderSectionTabs(this.draftTabs().map((t) => t.id));
    this.showArrangeModal.set(false);
  }

  openSaveSectionModal(sectionId?: string, title?: string) {
    const id = sectionId || this.store.activeSectionId();
    if (!id) return;
    const resolvedTitle = title ?? this.store.tabs().find((t) => t.id === id)?.title ?? '';
    this.saveTargetId.set(id);
    this.saveSectionName.set(resolvedTitle);
    this.saveSectionDesc.set('');
    this.showSaveModal.set(true);
  }

  closeSaveSectionModal() {
    this.showSaveModal.set(false);
  }

  confirmSaveSection() {
    const saved = this.store.saveSectionAsTemplate(
      this.saveTargetId() ?? undefined,
      this.saveSectionName(),
      this.saveSectionDesc()
    );
    this.showSaveModal.set(false);
    if (saved) {
      this.savedToast.set(`Saved "${saved.name}" to Sections`);
      setTimeout(() => this.savedToast.set(null), 2600);
    }
  }
}
