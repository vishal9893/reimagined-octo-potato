import { JsonPipe } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest } from 'rxjs';
import { exportRowsToCsv } from '../../../shared/utils/dtt-csv-export.util';
import { DttDndService, DttDropZoneDirective } from '../../../core/layout/directives/dtt-index';
import { DttDashboardStore } from '../../../core/workspace/dtt-dashboard.store';
import { DTT_FILTER_DEFINITIONS, DragPayload, FlatNode } from '../../../core/models/dtt.model';
import { DttChartBuilderModalComponent } from '../../chart-builder/dtt-chart-builder-modal/dtt-chart-builder-modal.component';
import { DttChartExploreViewComponent } from '../../chart-builder/dtt-chart-explore-view/dtt-chart-explore-view.component';
import { DttDashboardTabsComponent } from '../../sections/dtt-dashboard-tabs/dtt-dashboard-tabs.component';
import { DttDatasetsViewComponent } from '../../datasets/dtt-datasets-view/dtt-datasets-view.component';
import { DttLayoutNodeComponent } from '../../widgets/dtt-layout-node/dtt-layout-node.component';
import { DttLayoutToolbarComponent } from '../dtt-layout-toolbar/dtt-layout-toolbar.component';
import { DttNativeFilterPanelComponent } from '../../filters/dtt-native-filter-panel/dtt-native-filter-panel.component';
import { DttPropertyInspectorComponent } from '../../widgets/dtt-property-inspector/dtt-property-inspector.component';
import { DttWidgetFocusModalComponent } from '../../../shared/dtt-widget-focus-modal/dtt-widget-focus-modal.component';
import { DttSqlLabViewComponent } from '../../sql-lab/dtt-sql-lab-view/dtt-sql-lab-view.component';
import { DttWidgetPaletteComponent } from '../../widgets/dtt-widget-palette/dtt-widget-palette.component';

@Component({
  selector: 'dtt-studio',
  standalone: true,
  imports: [
    JsonPipe,
    RouterLink,
    DttDropZoneDirective,
    DttLayoutToolbarComponent,
    DttDashboardTabsComponent,
    DttNativeFilterPanelComponent,
    DttLayoutNodeComponent,
    DttWidgetPaletteComponent,
    DttChartBuilderModalComponent,
    DttChartExploreViewComponent,
    DttSqlLabViewComponent,
    DttDatasetsViewComponent,
    DttPropertyInspectorComponent,
    DttWidgetFocusModalComponent,
  ],
  templateUrl: './dtt-studio.component.html',
  styleUrl: './dtt-studio.component.scss',
})
export class DttStudioComponent implements OnInit {
  readonly store = inject(DttDashboardStore);
  readonly dnd = inject(DttDndService<DragPayload>);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly routeParams$ = combineLatest([this.route.paramMap, this.route.queryParamMap]).pipe(
    takeUntilDestroyed()
  );

  readonly showJson = signal(false);
  readonly copiedMsg = signal(false);
  readonly saveToast = signal(false);
  readonly newTabTitle = signal('');
  readonly newDashTitle = signal('');
  private nativeFullscreenActive = false;
  private saveToastTimer: ReturnType<typeof setTimeout> | null = null;

  createNewDashboard(mode: 'blank' | 'sample', explicitId?: string) {
    if (mode === 'blank') {
      const id = this.store.startDraftDashboard(this.newDashTitle(), explicitId);
      this.newDashTitle.set('');
      this.store.activeModule.set('dashboards');
      this.router.navigate(['/dashboard', id]);
      return;
    }
    const entry = this.store.catalog.createDashboard(this.newDashTitle(), 'sample', explicitId);
    this.newDashTitle.set('');
    this.store.activeModule.set('dashboards');
    this.store.isEditMode.set(false);
    this.router.navigate(['/dashboard', entry.id]);
  }

  cloneSavedDashboard(id: string) {
    this.store.catalog.cloneDashboard(id);
  }

  deleteSavedDashboard(id: string, title?: string) {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Delete dashboard "${title || id}"? This action cannot be undone.`)
    ) {
      return;
    }
    this.store.catalog.deleteDashboard(id);
  }

  createFirstTab() {
    this.store.createSectionTab(this.newTabTitle());
    this.newTabTitle.set('');
  }

  readonly acceptNodeOnRoot = (p: DragPayload) => p.source !== 'palette-filter' && p.type !== 'section';
  readonly acceptFilterOnly = (p: DragPayload) => p.source === 'palette-filter';

  readonly activeGlobalPills = computed(() => {
    const f = this.store.filters();
    return DTT_FILTER_DEFINITIONS.filter((def) => def.isActive(f[def.key])).map((def) => ({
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
    this.routeParams$.subscribe(([params, query]) => {
      const id = params.get('id') || query.get('id');
      this.store.loadDashboardById(id);
    });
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
    this.triggerSaveToast();
  }

  private triggerSaveToast() {
    this.saveToast.set(true);
    if (this.saveToastTimer) clearTimeout(this.saveToastTimer);
    this.saveToastTimer = setTimeout(() => this.saveToast.set(false), 2000);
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

  exportFocusedCsv(fn: FlatNode) {
    const { dataset, rows } = this.store.getDatasetRowsForWidget(
      typeof fn.layoutProps.datasetId === 'string' ? fn.layoutProps.datasetId : undefined,
      fn.id
    );
    exportRowsToCsv(
      rows,
      dataset.columns.map((c) => c.name),
      String(fn.layoutProps.label || dataset.name)
    );
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange() {
    const isNativeFs = typeof document !== 'undefined' && !!document.fullscreenElement;
    if (isNativeFs) {
      this.nativeFullscreenActive = true;
    } else if (this.nativeFullscreenActive) {
      this.nativeFullscreenActive = false;
      if (this.store.isFullscreenMode()) {
        this.store.exitFullscreenMode();
      }
    }
  }

  @HostListener('window:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      if (this.store.focusedWidgetId()) {
        this.store.closeWidgetFocus();
        return;
      }
      if (this.store.selectedNodeId()) {
        this.store.selectNodeForEdit(null);
        return;
      }
      if (this.store.isFullscreenMode()) {
        this.store.exitFullscreenMode();
      }
      return;
    }

    const ctrl = event.ctrlKey || event.metaKey;
    if (!ctrl) return;

    if (event.key.toLowerCase() === 's') {
      event.preventDefault();
      if (this.store.activeDashboardId() && (!this.store.isDraftDashboard() || this.store.hasWidgets())) {
        this.store.saveNow();
        this.triggerSaveToast();
      }
      return;
    }

    const tag = (document.activeElement?.tagName ?? '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (event.key.toLowerCase() === 'z' && !event.shiftKey) {
      event.preventDefault();
      this.store.undo();
    } else if (event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey)) {
      event.preventDefault();
      this.store.redo();
    }
  }
}
