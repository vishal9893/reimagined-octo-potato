import { Component, computed, inject } from '@angular/core';
import { DttDashboardStore } from '../../../core/workspace/dtt-dashboard.store';
import {
  DEFAULT_COLUMN_SPAN,
  DTT_COLOR_PALETTES,
  DTT_WIDGET_VARIANTS,
  DttNodePropDefinition,
  clampColumnSpan,
  getInspectorProps,
} from '../../../core/models/dtt.model';

@Component({
  selector: 'dtt-property-inspector',
  standalone: true,
  templateUrl: './dtt-property-inspector.component.html',
  styleUrl: './dtt-property-inspector.component.scss',
})
export class DttPropertyInspectorComponent {
  readonly store = inject(DttDashboardStore);
  readonly variants = DTT_WIDGET_VARIANTS;
  readonly palettes = DTT_COLOR_PALETTES;

  readonly node = this.store.selectedNode;
  readonly widthOptions = [
    { value: 1, label: '1 / 12' },
    { value: 2, label: '2 / 12' },
    { value: 3, label: '3 / 12 (Quarter)' },
    { value: 4, label: '4 / 12 (Third)' },
    { value: 5, label: '5 / 12' },
    { value: 6, label: '6 / 12 (Half)' },
    { value: 7, label: '7 / 12' },
    { value: 8, label: '8 / 12 (Two-Thirds)' },
    { value: 9, label: '9 / 12 (Three-Quarters)' },
    { value: 10, label: '10 / 12' },
    { value: 11, label: '11 / 12' },
    { value: 12, label: '12 / 12 (Full Width)' },
  ];

  readonly parentColumn = computed(() => {
    const n = this.node();
    if (!n || (n.type !== 'chart' && n.type !== 'grid') || !n.parentId) return null;
    const parent = this.store.selectNode(n.parentId)();
    return parent?.type === 'column' ? parent : null;
  });

  readonly cardWidth = computed(() =>
    clampColumnSpan(this.parentColumn()?.layoutProps?.columnWidth ?? DEFAULT_COLUMN_SPAN)
  );

  readonly propDefs = computed(() => {
    const n = this.node();
    return n ? getInspectorProps(n.type) : [];
  });

  readonly activeDataset = computed(() => {
    const dsId = this.node()?.layoutProps?.datasetId;
    return this.store.datasetStore.getDatasetById(typeof dsId === 'string' ? dsId : undefined);
  });

  readonly metricColumns = computed(() =>
    this.activeDataset().columns.filter((c) => c.type === 'number' && c.name !== 'daysAgo')
  );

  readonly dimensionColumns = computed(() =>
    this.activeDataset().columns.filter((c) => c.type === 'string' && c.name !== 'id')
  );

  readValue(def: DttNodePropDefinition): string | number {
    const raw = this.node()?.layoutProps?.[def.key];
    if (raw !== undefined && raw !== null) return raw as string | number;
    return def.defaultValue !== undefined ? (def.defaultValue as string | number) : '';
  }

  onChange(def: DttNodePropDefinition, event: Event): void {
    const n = this.node();
    if (!n) return;
    const raw = (event.target as HTMLInputElement | HTMLSelectElement).value;
    if (def.editorType === 'number' || (def.editorType === 'select' && def.key === 'refreshIntervalSec')) {
      const val = raw === '' ? '' : Number(raw);
      this.store.updateLayoutProp(n.id, def.key, val);
    } else {
      this.store.updateLayoutProp(n.id, def.key, raw);
    }
  }

  resetProp(def: DttNodePropDefinition): void {
    const n = this.node();
    if (!n) return;
    this.store.updateLayoutProp(n.id, def.key, '');
  }

  onCardWidthChange(event: Event): void {
    const col = this.parentColumn();
    if (!col) return;
    const val = clampColumnSpan(Number((event.target as HTMLSelectElement).value));
    this.store.updateLayoutProp(col.id, 'columnWidth', val);
  }
}
