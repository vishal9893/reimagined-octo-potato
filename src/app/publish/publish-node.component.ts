import { Component, computed, inject, input } from '@angular/core';
import { BiWidgetRendererComponent } from '../components/bi-widget-renderer/bi-widget-renderer.component';
import { exportRowsToCsv } from '../core/utils/csv-export.util';
import { LayoutNodeJson, NodeType } from '../store/bi.model';
import { PublishStore } from './publish.store';

@Component({
  selector: 'app-publish-node',
  standalone: true,
  imports: [BiWidgetRendererComponent],
  templateUrl: './publish-node.component.html',
  styleUrl: './publish-node.component.scss',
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
