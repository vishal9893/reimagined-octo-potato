import { JsonPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { BiDndService, BiDropZoneDirective } from '../../dnd';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import { BI_FILTER_DEFINITIONS, DragPayload, SavedWorkspacePayload } from '../../store/bi.model';
import { DEFAULT_SECTIONS } from '../../store/sample-bi-data';
import { ChartBuilderModalComponent } from '../chart-builder-modal/chart-builder-modal.component';
import { ChartExploreViewComponent } from '../chart-explore-view/chart-explore-view.component';
import { DashboardTabsComponent } from '../dashboard-tabs/dashboard-tabs.component';
import { DatasetsViewComponent } from '../datasets-view/datasets-view.component';
import { LayoutNodeComponent } from '../layout-node/layout-node.component';
import { LayoutToolbarComponent } from '../layout-toolbar/layout-toolbar.component';
import { NativeFilterPanelComponent } from '../native-filter-panel/native-filter-panel.component';
import { SqlLabViewComponent } from '../sql-lab-view/sql-lab-view.component';
import { WidgetPaletteComponent } from '../widget-palette/widget-palette.component';

@Component({
  selector: 'app-studio',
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
  templateUrl: './studio.component.html',
  styleUrl: './studio.component.scss',
})
export class StudioComponent implements OnInit {
  readonly store = inject(BiDashboardStore);
  readonly dnd = inject(BiDndService<DragPayload>);
  readonly showJson = signal(false);
  readonly copiedMsg = signal(false);

  readonly acceptNodeOnRoot = (p: DragPayload) => p.source !== 'palette-filter' && p.type !== 'section';
  readonly acceptFilterOnly = (p: DragPayload) => p.source === 'palette-filter';

  readonly activeGlobalPills = computed(() => {
    const f = this.store.filters();
    return BI_FILTER_DEFINITIONS.filter((def) => def.isActive(f[def.key])).map((def) => ({
      key: def.key,
      label: `${def.shortLabel}: ${f[def.key]}`,
      defaultValue: def.defaultValue,
    }));
  });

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
    return !!p && p.source !== 'palette-filter' && p.type !== 'section';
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
