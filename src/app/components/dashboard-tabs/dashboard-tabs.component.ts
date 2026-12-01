import { Component, inject, signal } from '@angular/core';
import { BiDndService, BiDropZoneDirective } from '../../dnd';
import { DragPayload } from '../../store/bi.model';
import { BiDashboardStore } from '../../store/bi-dashboard.store';

@Component({
  selector: 'app-dashboard-tabs',
  standalone: true,
  imports: [BiDropZoneDirective],
  templateUrl: './dashboard-tabs.component.html',
  styleUrl: './dashboard-tabs.component.scss',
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
