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
import { DragPayload, SavedWorkspacePayload } from './store/bi.model';
import { DEFAULT_SECTIONS } from './store/sample-bi-data';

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

  isDraggingRow(): boolean {
    const p = this.dnd.draggingPayload();
    return !!p && p.source === 'canvas' && p.type === 'row';
  }

  showRowInsertSlots(): boolean {
    const p = this.dnd.draggingPayload();
    return !!p && p.source !== 'palette-filter';
  }

  ngOnInit() {
    const saved = localStorage.getItem('angular21_superset_sections_v1');
    if (saved) {
      const parsed: SavedWorkspacePayload = JSON.parse(saved);
      this.store.initFromSections(parsed.sections, parsed.filters);
    } else {
      this.store.initFromSections(structuredClone(DEFAULT_SECTIONS));
    }
  }

  onRowInsertDrop(payload: DragPayload, targetIndex: number) {
    if (payload.source === 'palette-filter') return;

    if (payload.type === 'row' && payload.source === 'canvas') {
      this.store.moveNode(payload.nodeId, null, targetIndex);
      return;
    }

    if (payload.type === 'chart' || payload.type === 'grid') {
      if (payload.source === 'palette-node') {
        this.store.dropWidgetAnywhere(
          { kind: 'palette', type: payload.type, layoutProps: payload.layoutProps },
          null,
          targetIndex
        );
      } else {
        this.store.dropWidgetAnywhere({ kind: 'canvas', nodeId: payload.nodeId }, null, targetIndex);
      }
      return;
    }

    if (payload.type === 'column') {
      const rowId = this.store.addNode(null, 'row', {}, targetIndex);
      if (payload.source === 'palette-node') {
        this.store.addNode(rowId, 'column', { ...payload.layoutProps });
      } else {
        this.store.moveNode(payload.nodeId, rowId, 0);
      }
    }
  }

  onRootCanvasDrop(payload: DragPayload) {
    this.onRowInsertDrop(payload, this.store.activeRowIds().length);
  }
}
