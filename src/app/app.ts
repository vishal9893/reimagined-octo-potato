import { JsonPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { BiDndService, BiDropZoneDirective } from 'bi-dnd';
import { ChartBuilderModalComponent } from './components/chart-builder-modal.component';
import { ChartExploreViewComponent } from './components/chart-explore-view.component';
import { DashboardTabsComponent } from './components/dashboard-tabs.component';
import { DatasetsViewComponent } from './components/datasets-view.component';
import { LayoutNodeComponent } from './components/layout-node.component';
import { LayoutToolbarComponent } from './components/layout-toolbar.component';
import { NativeFilterPanelComponent } from './components/native-filter-panel.component';
import { SqlLabViewComponent } from './components/sql-lab-view.component';
import { WidgetPaletteComponent } from './components/widget-palette.component';
import { BiDashboardStore } from './store/bi-dashboard.store';
import { DragPayload } from './store/bi.model';
import { DEFAULT_DASHBOARDS } from './store/sample-bi-data';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    JsonPipe,
    BiDropZoneDirective,
    LayoutToolbarComponent,
    DashboardTabsComponent,
    NativeFilterPanelComponent,
    LayoutNodeComponent,
    WidgetPaletteComponent,
    ChartBuilderModalComponent,
    ChartExploreViewComponent,
    SqlLabViewComponent,
    DatasetsViewComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);
  readonly showJson = signal(false);

  readonly acceptNodeOnRoot = (p: DragPayload) => p.source !== 'palette-filter';

  ngOnInit() {
    const saved = localStorage.getItem('angular21_superset_bi_v1');
    if (saved) {
      this.store.initFromDashboards(JSON.parse(saved));
    } else {
      this.store.initFromDashboards(DEFAULT_DASHBOARDS);
    }
  }

  onRootCanvasDrop(payload: DragPayload) {
    if (payload.source === 'palette-filter') return;

    if (payload.type === 'widget') {
      if (payload.source === 'palette-node') {
        this.store.dropWidgetAnywhere({ kind: 'palette', props: payload.props }, null);
      } else {
        this.store.dropWidgetAnywhere({ kind: 'canvas', nodeId: payload.nodeId }, null);
      }
      return;
    }

    if (payload.type === 'column') {
      const rowId = this.store.addNode(null, 'row', { label: 'New Row' });
      if (payload.source === 'palette-node') {
        this.store.addNode(rowId, 'column', { ...payload.props });
      } else {
        this.store.moveNode(payload.nodeId, rowId, 0);
      }
    }
  }
}
