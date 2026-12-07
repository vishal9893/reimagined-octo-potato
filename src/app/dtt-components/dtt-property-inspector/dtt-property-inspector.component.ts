import { Component, computed, inject } from '@angular/core';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import {
  DTT_COLOR_PALETTES,
  DTT_WIDGET_VARIANTS,
  DttNodePropDefinition,
  getInspectorProps,
} from '../../dtt-store/dtt.model';

@Component({
  selector: 'dtt-property-inspector',
  standalone: true,
  templateUrl: './dtt-property-inspector.component.html',
  styleUrl: './dtt-property-inspector.component.scss',
})
export class PropertyInspectorComponent {
  readonly store = inject(DttDashboardStore);
  readonly variants = DTT_WIDGET_VARIANTS;
  readonly palettes = DTT_COLOR_PALETTES;

  readonly node = this.store.selectedNode;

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
}
