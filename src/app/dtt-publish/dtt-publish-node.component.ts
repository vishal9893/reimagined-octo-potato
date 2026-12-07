import { Component, computed, effect, inject, input } from '@angular/core';
import { DttWidgetRendererComponent } from '../dtt-components/dtt-widget-renderer/dtt-widget-renderer.component';
import { exportRowsToCsv, exportWidgetAsPng } from '../dtt-core/dtt-utils/dtt-csv-export.util';
import { LayoutNodeJson, NodeType, clampColumnSpan, toWidgetHeightPx } from '../dtt-store/dtt.model';
import { DttPublishStore } from './dtt-publish.store';

@Component({
  selector: 'dtt-publish-node',
  standalone: true,
  imports: [DttWidgetRendererComponent],
  templateUrl: './dtt-publish-node.component.html',
  styleUrl: './dtt-publish-node.component.scss',
})
export class DttPublishNodeComponent {
  readonly publishStore = inject(DttPublishStore);
  readonly node = input.required<LayoutNodeJson>();

  readonly widgetData = computed(() => this.publishStore.getRowsForWidget(this.node()));

  constructor() {
    effect((onCleanup) => {
      const n = this.node();
      const sec = this.isWidget(n.type) ? Number(n.layoutProps?.refreshIntervalSec ?? 0) : 0;
      if (sec > 0 && typeof window !== 'undefined') {
        const timer = setInterval(
          () => this.publishStore.refreshWidgetData(n.id, n.layoutProps?.datasetId),
          sec * 1000
        );
        onCleanup(() => clearInterval(timer));
      }
    });
  }

  isWidget(type: NodeType): boolean {
    return type === 'chart' || type === 'grid';
  }

  heightPx(widgetHeight?: number): number | null {
    return widgetHeight ? toWidgetHeightPx(widgetHeight) : null;
  }

  colSpan(width?: number): number {
    return clampColumnSpan(width);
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

  exportPng(event: Event) {
    const n = this.node();
    const card = (event.currentTarget as HTMLElement | null)?.closest('.pub-widget-card') as HTMLElement | null;
    exportWidgetAsPng(card, String(n.layoutProps?.label || n.id), String(n.layoutProps?.label || 'Chart'));
  }
}
