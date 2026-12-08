import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { DttDraggableDirective } from '../../dtt-directive/dtt-index';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import {
  DttFilterPreset,
  DttFilterState,
  DttPaletteBlock,
  DragPayload,
} from '../../dtt-store/dtt.model';
import { DttGridTargetPopoverComponent, PlacementTargetItem } from './dtt-grid-target-popover.component';
import { DttSavedSectionTemplate } from '../../dtt-store/dtt-section-library.store';
export type { DragPayload } from '../../dtt-store/dtt.model';

@Component({
  selector: 'dtt-widget-palette',
  standalone: true,
  imports: [DttDraggableDirective, DttGridTargetPopoverComponent],
  templateUrl: './dtt-widget-palette.component.html',
  styleUrl: './dtt-widget-palette.component.scss',
})
export class DttWidgetPaletteComponent {
  readonly store = inject(DttDashboardStore);
  readonly tab = signal<'charts' | 'sections'>('charts');
  readonly chartItems = this.store.chartItems;
  readonly sectionTemplates = this.store.sectionTemplates;
  readonly filterDefs = this.store.filterDefinitions;
  readonly filterChips = this.store.filterPresets;

  readonly paletteSearch = signal('');
  readonly datasetFilter = signal<'all' | 'ds-sales' | 'ds-marketing' | 'ds-support'>('all');
  readonly quickSectionName = signal('');
  readonly sectionSavedNote = signal<string | null>(null);

  readonly placementItem = signal<PlacementTargetItem | null>(null);
  readonly placementKey = signal<string | null>(null);
  readonly popoverTop = signal(80);
  readonly popoverLeft = signal(260);
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly filteredChartItems = computed(() => {
    const q = this.paletteSearch().trim().toLowerCase();
    const ds = this.datasetFilter();
    return this.chartItems().filter((item) => {
      if (ds !== 'all' && item.layoutProps.datasetId !== ds) return false;
      if (q && !item.label.toLowerCase().includes(q) && !item.desc.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  openNodePlacement(item: DttPaletteBlock, event: Event, toggle = false) {
    event.stopPropagation();
    if (item.type === 'section' && item.template) {
      if (toggle) this.store.addSectionFromTemplate(item.template);
      return;
    }
    if (item.type !== 'chart' && item.type !== 'grid') return;

    if (toggle && this.placementKey() === item.id) {
      this.closePlacement();
      return;
    }
    this.openPopover(
      item.id,
      { kind: 'node', nodeType: item.type, label: item.label, layoutProps: { ...item.layoutProps } },
      event.currentTarget as HTMLElement | null
    );
  }

  openFilterPlacement(f: DttFilterPreset, event: Event, toggle = false) {
    event.stopPropagation();
    if (toggle && this.placementKey() === f.id) {
      this.closePlacement();
      return;
    }
    this.openPopover(
      f.id,
      { kind: 'filter', label: f.label, filterKey: f.key, filterValue: f.value },
      event.currentTarget as HTMLElement | null
    );
  }

  private openPopover(key: string, payload: PlacementTargetItem, anchorEl: HTMLElement | null) {
    this.cancelClosePlacement();
    if (anchorEl && typeof window !== 'undefined') {
      const rect = anchorEl.getBoundingClientRect();
      const left = Math.min(rect.right + 10, window.innerWidth - 392);
      const top = Math.max(12, Math.min(rect.top - 16, window.innerHeight - 430));
      this.popoverLeft.set(left);
      this.popoverTop.set(top);
    }
    this.placementKey.set(key);
    this.placementItem.set(payload);
  }

  scheduleClosePlacement() {
    this.cancelClosePlacement();
    this.closeTimer = setTimeout(() => this.closePlacement(), 180);
  }

  cancelClosePlacement() {
    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  closePlacement() {
    this.cancelClosePlacement();
    this.placementItem.set(null);
    this.placementKey.set(null);
  }

  @HostListener('document:click')
  onDocClick() {
    if (this.placementItem()) this.closePlacement();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closePlacement();
  }

  readonly customKey = signal<keyof DttFilterState>('region');
  readonly customValue = signal('East');

  createCustomFilter() {
    const val = this.customValue().trim();
    if (!val) return;
    this.store.filterStore.createCustomPreset(this.customKey(), val);
    this.customValue.set('');
  }

  removePaletteFilter(id: string) {
    this.store.filterStore.removeCustomPreset(id);
  }

  saveActiveSectionToLibrary() {
    const saved = this.store.saveSectionAsTemplate(
      this.store.activeSectionId(),
      this.quickSectionName()
    );
    if (saved) {
      this.quickSectionName.set('');
      this.sectionSavedNote.set(`Saved "${saved.name}"`);
      setTimeout(() => this.sectionSavedNote.set(null), 2200);
    }
  }

  addSavedSection(item: DttSavedSectionTemplate) {
    this.store.addSectionFromTemplate(item.template);
  }

  deleteSavedSection(id: string, name: string, event: Event) {
    event.stopPropagation();
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Remove saved section "${name}" from Sections Library?`)
    ) {
      return;
    }
    this.store.sectionLibrary.deleteSavedSection(id);
  }

  toSavedSectionPayload(item: DttSavedSectionTemplate): DragPayload {
    return {
      source: 'palette-node',
      type: 'section',
      name: 'section',
      layoutProps: { label: item.name },
      template: item.template,
    };
  }

  toNodePayload(item: DttPaletteBlock): DragPayload {
    return {
      source: 'palette-node',
      type: item.type,
      name: item.type,
      layoutProps: { ...item.layoutProps },
      ...(item.template ? { template: item.template } : {}),
    };
  }

  toFilterPayload(f: { key: keyof DttFilterState; value: string }): DragPayload {
    return { source: 'palette-filter', filterKey: f.key, filterValue: f.value };
  }
}
