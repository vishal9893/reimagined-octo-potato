import { JsonPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { BiDndService, BiDropZoneDirective } from './dnd';
import { ChartBuilderModalComponent } from './components/chart-builder-modal/chart-builder-modal.component';
import { ChartExploreViewComponent } from './components/chart-explore-view/chart-explore-view.component';
import { DashboardTabsComponent } from './components/dashboard-tabs/dashboard-tabs.component';
import { DatasetsViewComponent } from './components/datasets-view/datasets-view.component';
import { LayoutNodeComponent } from './components/layout-node/layout-node.component';
import { LayoutToolbarComponent } from './components/layout-toolbar/layout-toolbar.component';
import { NativeFilterPanelComponent } from './components/native-filter-panel/native-filter-panel.component';
import { SqlLabViewComponent } from './components/sql-lab-view/sql-lab-view.component';
import { WidgetPaletteComponent } from './components/widget-palette/widget-palette.component';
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
  styleUrl: './app.scss',
})
export class App implements OnInit {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);
  readonly showJson = signal(false);
  readonly copiedMsg = signal(false);

  readonly acceptNodeOnRoot = (p: DragPayload) => p.source !== 'palette-filter';
  readonly acceptFilterOnly = (p: DragPayload) => p.source === 'palette-filter';

  isDraggingFilter(): boolean {
    return this.dnd.draggingPayload()?.source === 'palette-filter';
  }

  onScopedFilterDrop(payload: DragPayload, level: 'dashboard' | 'section') {
    if (payload.source === 'palette-filter') {
      this.store.addScopedFilterChip(level, payload.filterKey, payload.filterValue);
    }
  }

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
      this.store.initFromSections(parsed.sections, parsed.filters, parsed);
    } else {
      this.store.initFromSections(structuredClone(DEFAULT_SECTIONS));
    }
  }

  onRowInsertDrop(payload: DragPayload, targetIndex: number) {
    if (payload.source === 'palette-filter') return;

    if (payload.type === 'section' && payload.source === 'palette-node') {
      if (payload.template) {
        this.store.addSectionFromTemplate(payload.template);
      } else {
        this.store.createSectionTab(String(payload.layoutProps?.label ?? ''));
      }
      return;
    }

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

  onSaveClick() {
    this.store.saveNow();
    this.showJson.set(true);
  }

  copyFullJson() {
    const json = JSON.stringify(this.store.getFullWorkspacePayload(), null, 2);
    navigator.clipboard?.writeText(json);
    this.copiedMsg.set(true);
    setTimeout(() => this.copiedMsg.set(false), 1800);
  }

  downloadFullJson() {
    const json = JSON.stringify(this.store.getFullWorkspacePayload(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dashboard-layout.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  onRootCanvasDrop(payload: DragPayload) {
    this.onRowInsertDrop(payload, this.store.activeRowIds().length);
  }
}
