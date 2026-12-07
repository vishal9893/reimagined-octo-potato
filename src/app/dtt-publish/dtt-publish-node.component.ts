import { Component, computed, inject, input } from '@angular/core';
import { DttWidgetRendererComponent } from '../dtt-components/dtt-widget-renderer/dtt-widget-renderer.component';
import { exportRowsToCsv } from '../dtt-core/dtt-utils/dtt-csv-export.util';
import { LayoutNodeJson, NodeType } from '../dtt-store/dtt.model';
import { PublishStore } from './dtt-publish.store';

@Component({
  selector: 'dtt-publish-node',
  standalone: true,
  imports: [DttWidgetRendererComponent],
  templateUrl: './dtt-publish-node.component.html',
  styleUrl: './dtt-publish-node.component.scss',
})
export class PublishNodeComponent {
  readonly publishStore = inject(PublishStore);
  readonly node = input.required<LayoutNodeJson>();

  readonly widgetData = computed(() => this.publishStore.getRowsForWidget(this.node()));

  isWidget(type: NodeType): boolean {
    return type === 'chart' || type === 'grid';
  }

  heightPx(widgetHeight?: number): number | null {
    if (!widgetHeight) return null;
    const val = Number(widgetHeight);
    return val > 30 ? val : val * 40;
  }

  colSpan(width?: number): number {
    return Math.min(12, Math.max(1, Number(width ?? 6)));
  }

  onCrossFilterToggle(evt: { dimension: string; value: string }) {
    this.publishStore.toggleCrossFilter(evt.dimension, evt.value);
  }

  exportCsv() {
    const n = this.node();
    const { dataset, rows } = this.widgetData();
    exportRowsToCsv(
      rows,
      dataset.columns.map((c) => c.name),
      String(n.layoutProps?.label || dataset.name)
    );
  }
}
