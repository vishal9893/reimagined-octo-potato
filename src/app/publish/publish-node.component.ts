import { Component, computed, inject, input } from '@angular/core';
import { BiWidgetRendererComponent } from '../components/bi-widget-renderer/bi-widget-renderer.component';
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
    const cols = dataset.columns.map((c) => c.name);
    const header = cols.join(',');
    const lines = rows.map((r) =>
      cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${String(n.layoutProps?.label || dataset.name).toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
