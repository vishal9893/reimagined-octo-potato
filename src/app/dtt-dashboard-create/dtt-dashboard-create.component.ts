import { JsonPipe } from '@angular/common';
import { Component, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { combineLatest } from 'rxjs';
import { DttChartBuilderModalComponent } from '../dtt-components/dtt-chart-builder-modal/dtt-chart-builder-modal.component';
import { DttChartExploreViewComponent } from '../dtt-components/dtt-chart-explore-view/dtt-chart-explore-view.component';
import { DttDashboardTabsComponent } from '../dtt-components/dtt-dashboard-tabs/dtt-dashboard-tabs.component';
import { DttDatasetsViewComponent } from '../dtt-components/dtt-datasets-view/dtt-datasets-view.component';
import { DttLayoutNodeComponent } from '../dtt-components/dtt-layout-node/dtt-layout-node.component';
import { DttLayoutToolbarComponent } from '../dtt-components/dtt-layout-toolbar/dtt-layout-toolbar.component';
import { DttNativeFilterPanelComponent } from '../dtt-components/dtt-native-filter-panel/dtt-native-filter-panel.component';
import { DttPropertyInspectorComponent } from '../dtt-components/dtt-property-inspector/dtt-property-inspector.component';
import { DttWidgetFocusModalComponent } from '../dtt-components/dtt-shared/dtt-widget-focus-modal/dtt-widget-focus-modal.component';
import { DttSqlLabViewComponent } from '../dtt-components/dtt-sql-lab-view/dtt-sql-lab-view.component';
import { DttWidgetPaletteComponent } from '../dtt-components/dtt-widget-palette/dtt-widget-palette.component';
import { exportRowsToCsv } from '../dtt-core/dtt-utils/dtt-csv-export.util';
import { DttDndService, DttDropZoneDirective } from '../dtt-directive/dtt-index';
import { DTT_FILTER_DEFINITIONS, DragPayload, FlatNode } from '../dtt-store/dtt.model';
import { DttDashboardCreateStore } from './dtt-dashboard-create.store';

@Component({
  selector: 'dtt-dashboard-create',
  standalone: true,
  imports: [
    JsonPipe,
    DttDropZoneDirective,
    DttLayoutToolbarComponent,
    DttWidgetPaletteComponent,
    DttDashboardTabsComponent,
    DttLayoutNodeComponent,
    DttNativeFilterPanelComponent,
    DttPropertyInspectorComponent,
    DttChartBuilderModalComponent,
    DttChartExploreViewComponent,
    DttSqlLabViewComponent,
    DttDatasetsViewComponent,
    DttWidgetFocusModalComponent,
  ],
  templateUrl: './dtt-dashboard-create.component.html',
  styleUrl: './dtt-dashboard-create.component.scss',
})
export class DttDashboardCreateComponent implements OnInit {
  readonly createStore = inject(DttDashboardCreateStore);
  readonly store = this.createStore.dashboardStore;
  readonly dnd = inject(DttDndService<DragPayload>);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams$ = combineLatest([this.route.paramMap, this.route.queryParamMap]).pipe(
    takeUntilDestroyed()
  );

  readonly showJson = signal(false);
  readonly copiedMsg = signal(false);
  readonly saveToast = signal(false);
  private nativeFullscreenActive = false;
  private saveToastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const evt = this.store.widgetChangeEvent();
      if (!evt) return;

      if (evt.added.length > 0) {
        console.log('Widgets added:', evt.added, 'via', evt.action);
      }
      if (evt.removed.length > 0) {
        console.log('Widgets removed:', evt.removed, 'via', evt.action);
      }
    });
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

  ngOnInit(): void {
    this.routeParams$.subscribe(([params, query]) => {
      const id = params.get('id') || query.get('id') || undefined;
      this.createStore.initBlankDraft(id);
    });
  }

  onSaveClick(): void {
    this.createStore.saveDraft();
    this.triggerSaveToast();
  }

  private triggerSaveToast(): void {
    this.saveToast.set(true);
    if (this.saveToastTimer) clearTimeout(this.saveToastTimer);
    this.saveToastTimer = setTimeout(() => this.saveToast.set(false), 2000);
  }

  copyFullJson(): void {
    const json = JSON.stringify(this.store.getFullWorkspacePayload(), null, 2);
    navigator.clipboard?.writeText(json);
    this.copiedMsg.set(true);
    setTimeout(() => this.copiedMsg.set(false), 1800);
  }

  downloadFullJson(): void {
    const json = JSON.stringify(this.store.getFullWorkspacePayload(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dashboard-layout.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  isDraggingFilter(): boolean {
    return this.dnd.draggingPayload()?.source === 'palette-filter';
  }

  showRowInsertSlots(): boolean {
    const p = this.dnd.draggingPayload();
    return !!p && p.source !== 'palette-filter' && p.type !== 'section';
  }

  onScopedFilterDrop(payload: DragPayload, level: 'dashboard' | 'section'): void {
    if (payload.source === 'palette-filter') {
      this.store.addScopedFilterChip(level, payload.filterKey, payload.filterValue);
    }
  }

  onRowInsertDrop(payload: DragPayload, targetIndex: number): void {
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
      if (payload.source === 'palette-node') {
        this.store.dropColumnAsNewRow({ kind: 'palette', layoutProps: payload.layoutProps }, targetIndex);
      } else {
        this.store.dropColumnAsNewRow({ kind: 'canvas', nodeId: payload.nodeId }, targetIndex);
      }
    }
  }

  onRootCanvasDrop(payload: DragPayload): void {
    this.onRowInsertDrop(payload, this.store.activeRowIds().length);
  }

  exportFocusedCsv(fn: FlatNode): void {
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
  onFullscreenChange(): void {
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
  onGlobalKeydown(event: KeyboardEvent): void {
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
      if (!this.store.isDraftDashboard() || this.store.hasWidgets()) {
        this.onSaveClick();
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
