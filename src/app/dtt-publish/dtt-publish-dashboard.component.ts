import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest } from 'rxjs';
import { DynamicFilterControlsComponent } from '../dtt-components/dtt-shared/dtt-dynamic-filter-controls/dtt-dynamic-filter-controls.component';
import { exportRowsToCsv, exportWidgetAsPng } from '../dtt-core/dtt-utils/dtt-csv-export.util';
import { DttDashboardStore } from '../dtt-store/dtt-dashboard.store';
import {
  AUTO_REFRESH_OPTIONS,
  DTT_COLOR_PALETTES,
  DTT_FILTER_DEFINITIONS,
  DttFilterState,
  ColorPaletteId,
  LayoutNodeJson,
} from '../dtt-store/dtt.model';
import { DttWidgetRendererComponent } from '../dtt-components/dtt-widget-renderer/dtt-widget-renderer.component';
import { PublishNodeComponent } from './dtt-publish-node.component';
import { PublishStore } from './dtt-publish.store';

@Component({
  selector: 'dtt-publish-dashboard',
  standalone: true,
  imports: [RouterLink, PublishNodeComponent, DynamicFilterControlsComponent, DttWidgetRendererComponent],
  templateUrl: './dtt-publish-dashboard.component.html',
  styleUrl: './dtt-publish-dashboard.component.scss',
})
export class PublishDashboardComponent implements OnInit {
  readonly publishStore = inject(PublishStore);
  readonly studioStore = inject(DttDashboardStore);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams$ = combineLatest([this.route.paramMap, this.route.queryParamMap]).pipe(
    takeUntilDestroyed()
  );

  readonly palettes = DTT_COLOR_PALETTES;
  readonly refreshOptions = AUTO_REFRESH_OPTIONS;
  readonly filterDefs = DTT_FILTER_DEFINITIONS;
  readonly showJsonEditor = signal(false);
  readonly showFilters = signal(true);
  readonly draftJson = signal(this.publishStore.rawJsonText());
  readonly copied = signal(false);

  ngOnInit() {
    this.routeParams$.subscribe(([params, query]) => {
      const id = params.get('id') || query.get('id');
      this.publishStore.loadById(id);
      this.draftJson.set(this.publishStore.rawJsonText());
    });
  }

  readonly newChipScope = signal<'dashboard' | 'section'>('dashboard');
  readonly newChipKey = signal<keyof DttFilterState>('region');
  readonly newChipValue = signal('');

  addScopedFilter() {
    const val = this.newChipValue().trim();
    if (!val) return;
    this.publishStore.addScopedChip(this.newChipScope(), this.newChipKey(), val);
    this.newChipValue.set('');
    if (this.showJsonEditor()) {
      this.draftJson.set(this.publishStore.rawJsonText());
    }
  }

  toggleJsonPanel() {
    const next = !this.showJsonEditor();
    if (next) {
      this.draftJson.set(this.publishStore.rawJsonText());
    }
    this.showJsonEditor.set(next);
  }

  applyDraftJson() {
    this.publishStore.applyJsonText(this.draftJson(), true);
  }

  syncFromStudio() {
    this.publishStore.syncFromStudioStorage();
    this.draftJson.set(this.publishStore.rawJsonText());
  }

  loadSample() {
    this.publishStore.loadDefaultSample();
    this.draftJson.set(this.publishStore.rawJsonText());
  }

  onFileUpload(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      this.draftJson.set(content);
      this.publishStore.applyJsonText(content, true);
    };
    reader.readAsText(file);
  }

  copyJson() {
    navigator.clipboard?.writeText(this.publishStore.rawJsonText());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1600);
  }

  onDynamicFilterChange(evt: { key: keyof DttFilterState; value: string | number }) {
    this.publishStore.updateFilter(evt.key, evt.value as never);
    if (this.showJsonEditor()) this.draftJson.set(this.publishStore.rawJsonText());
  }

  onPaletteChange(event: Event) {
    this.publishStore.setColorPalette((event.target as HTMLSelectElement).value as ColorPaletteId);
    if (this.showJsonEditor()) this.draftJson.set(this.publishStore.rawJsonText());
  }

  onAutoRefreshChange(event: Event) {
    this.publishStore.setAutoRefresh(Number((event.target as HTMLSelectElement).value));
  }

  printDashboard() {
    if (typeof window !== 'undefined') window.print();
  }

  exportFocusedCsv(node: LayoutNodeJson) {
    const { dataset, rows } = this.publishStore.getRowsForWidget(node);
    exportRowsToCsv(rows, dataset.columns.map((c) => c.name), String(node.layoutProps?.label || dataset.name));
  }

  exportFocusedPng(event: Event, node: LayoutNodeJson) {
    const modal = (event.currentTarget as HTMLElement | null)?.closest('.focus-modal') as HTMLElement | null;
    exportWidgetAsPng(modal?.querySelector('.focus-body') ?? modal, String(node.layoutProps?.label || node.id), String(node.layoutProps?.label || 'Chart'));
  }
}
