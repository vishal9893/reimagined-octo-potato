import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DynamicFilterControlsComponent } from '../components/shared/dynamic-filter-controls/dynamic-filter-controls.component';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import {
  BI_COLOR_PALETTES,
  BI_FILTER_DEFINITIONS,
  BiFilterState,
  ColorPaletteId,
} from '../store/bi.model';
import { PublishNodeComponent } from './publish-node.component';
import { PublishStore } from './publish.store';

@Component({
  selector: 'app-publish-dashboard',
  standalone: true,
  imports: [RouterLink, PublishNodeComponent, DynamicFilterControlsComponent],
  templateUrl: './publish-dashboard.component.html',
  styleUrl: './publish-dashboard.component.scss',
})
export class PublishDashboardComponent {
  readonly publishStore = inject(PublishStore);
  readonly studioStore = inject(BiDashboardStore);

  readonly palettes = BI_COLOR_PALETTES;
  readonly filterDefs = BI_FILTER_DEFINITIONS;
  readonly showJsonEditor = signal(false);
  readonly showFilters = signal(true);
  readonly draftJson = signal(this.publishStore.rawJsonText());
  readonly copied = signal(false);

  readonly newChipScope = signal<'dashboard' | 'section'>('dashboard');
  readonly newChipKey = signal<keyof BiFilterState>('region');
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

  onDynamicFilterChange(evt: { key: keyof BiFilterState; value: string | number }) {
    this.publishStore.updateFilter(evt.key, evt.value as never);
    if (this.showJsonEditor()) this.draftJson.set(this.publishStore.rawJsonText());
  }

  onPaletteChange(event: Event) {
    this.publishStore.setColorPalette((event.target as HTMLSelectElement).value as ColorPaletteId);
    if (this.showJsonEditor()) this.draftJson.set(this.publishStore.rawJsonText());
  }
}
