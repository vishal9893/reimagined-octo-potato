import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { DttDndService, DttDraggableDirective, DttDropZoneDirective } from '../../dtt-directive/dtt-index';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import { DttSavedSectionTemplate } from '../../dtt-store/dtt-section-library.store';
import {
  DragPayload,
  DttFieldItem,
  DttFilterPreset,
  DttPaletteBlock,
  isFilterDragPayload,
} from '../../dtt-store/dtt.model';
import { DttGridTargetPopoverComponent, PlacementTargetItem } from './dtt-grid-target-popover.component';
export type { DragPayload } from '../../dtt-store/dtt.model';

function parseCustomObjectInput(raw: string): Record<string, unknown> | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return { value: parsed };
  } catch {
    return { note: trimmed };
  }
}

@Component({
  selector: 'dtt-widget-palette',
  standalone: true,
  imports: [DttDraggableDirective, DttDropZoneDirective, DttGridTargetPopoverComponent],
  templateUrl: './dtt-widget-palette.component.html',
  styleUrl: './dtt-widget-palette.component.scss',
})
export class DttWidgetPaletteComponent {
  readonly store = inject(DttDashboardStore);
  readonly dnd = inject(DttDndService<DragPayload>);
  readonly tab = signal<'charts' | 'sections' | 'fields'>('charts');
  readonly chartItems = this.store.chartItems;
  readonly sectionTemplates = this.store.sectionTemplates;
  readonly fields = this.store.fields;
  readonly chartGroupedFields = this.store.chartGroupedFields;
  readonly activeFieldCategories = this.store.activeChartCategories;
  readonly filterChips = this.store.activeChartFilterPresets;

  readonly paletteSearch = signal('');
  readonly fieldSearch = signal('');
  readonly fieldChartFilter = signal<string>('all');
  readonly fieldCategoryFilter = signal<'all' | 'Dimension' | 'Metric'>('all');
  readonly datasetFilter = signal<'all' | 'ds-sales' | 'ds-marketing' | 'ds-support'>('all');
  readonly quickSectionName = signal('');
  readonly sectionSavedNote = signal<string | null>(null);

  readonly showCustomFieldForm = signal(false);
  readonly newFieldName = signal('');
  readonly newFieldType = signal<'string' | 'number'>('string');
  readonly newFieldSample = signal('');
  readonly newFieldObjectJson = signal('');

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

  readonly filteredChartFieldGroups = computed(() => {
    const q = this.fieldSearch().trim().toLowerCase();
    const chartFilter = this.fieldChartFilter();
    const catFilter = this.fieldCategoryFilter();

    return this.chartGroupedFields()
      .filter((g) => chartFilter === 'all' || g.widgetId === chartFilter)
      .map((g) => ({
        ...g,
        fields: g.fields.filter((f) => {
          const cat = f.categoryLabel ?? (f.type === 'number' ? 'Metric' : 'Dimension');
          if (catFilter !== 'all' && cat !== catFilter) return false;
          if (!q) return true;
          const objText = f.data ? JSON.stringify(f.data).toLowerCase() : '';
          const chartsText = (f.chartNames ?? []).join(' ').toLowerCase();
          return (
            f.label.toLowerCase().includes(q) ||
            g.chartName.toLowerCase().includes(q) ||
            chartsText.includes(q) ||
            cat.toLowerCase().includes(q) ||
            objText.includes(q)
          );
        }),
      }))
      .filter((g) => g.isLoading || g.fields.length > 0);
  });

  readonly filterKeyOptions = computed(() => {
    const keys = new Set<string>();
    for (const f of this.fields()) keys.add(f.name);
    return [...keys];
  });

  readonly isFilterPayload = (p: DragPayload) => isFilterDragPayload(p);

  isDraggingFilter(): boolean {
    return isFilterDragPayload(this.dnd.draggingPayload());
  }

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
      {
        kind: 'filter',
        label: f.label,
        filterKey: f.key,
        filterValue: f.value,
        options: { fieldType: f.fieldType, datasetId: f.datasetId, data: f.data },
      },
      event.currentTarget as HTMLElement | null
    );
  }

  openFieldPlacement(f: DttFieldItem, event: Event, toggle = false) {
    event.stopPropagation();
    if (toggle && this.placementKey() === f.id) {
      this.closePlacement();
      return;
    }
    this.openPopover(
      f.id,
      { kind: 'field', label: `${f.label} (${f.chartNames?.join(', ') || f.datasetName})`, field: f },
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

  readonly customKey = signal<string>('');
  readonly customValue = signal('');
  readonly customObjectJson = signal('');

  effectiveCustomKey(): string {
    const current = this.customKey();
    const opts = this.filterKeyOptions();
    if (current && opts.includes(current)) return current;
    return opts[0] ?? '';
  }

  createCustomFieldItem() {
    const name = this.newFieldName().trim();
    if (!name) return;
    const rawSample = this.newFieldSample().trim();
    const sample =
      rawSample === ''
        ? undefined
        : this.newFieldType() === 'number' && !Number.isNaN(Number(rawSample))
          ? Number(rawSample)
          : rawSample;
    const data = parseCustomObjectInput(this.newFieldObjectJson());
    this.store.datasetStore.addCustomField(name, this.newFieldType(), undefined, sample, data);
    this.newFieldName.set('');
    this.newFieldSample.set('');
    this.newFieldObjectJson.set('');
    this.showCustomFieldForm.set(false);
  }

  removeCustomFieldItem(id: string, event: Event) {
    event.stopPropagation();
    this.store.datasetStore.removeCustomField(id);
  }

  createCustomFilter() {
    const key = this.effectiveCustomKey();
    const val = this.customValue().trim();
    if (!key || !val) return;
    const matchedField = this.fields().find((f) => f.name === key);
    const data = parseCustomObjectInput(this.customObjectJson());
    this.store.filterStore.createCustomPreset(key, val, {
      fieldType: matchedField?.type,
      datasetId: matchedField?.datasetId,
      data,
    });
    this.customValue.set('');
    this.customObjectJson.set('');
  }

  onQuickFilterZoneDrop(payload: DragPayload) {
    this.store.filterStore.addPresetFromDragPayload(payload);
  }

  formatObjectTooltip(data?: Record<string, unknown>): string {
    return data ? JSON.stringify(data) : '';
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

  toFilterPayload(f: DttFilterPreset): DragPayload {
    return {
      source: 'palette-filter',
      filterKey: f.key,
      filterValue: f.value,
      fieldType: f.fieldType,
      datasetId: f.datasetId,
      data: f.data,
    };
  }

  toFieldPayload(f: DttFieldItem): DragPayload {
    return {
      source: 'palette-field',
      field: f,
      data: f.data,
    };
  }
}
