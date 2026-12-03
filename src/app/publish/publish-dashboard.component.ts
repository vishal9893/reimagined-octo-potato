import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BiDashboardStore } from '../store/bi-dashboard.store';
import { BI_COLOR_PALETTES, BiFilterState, ColorPaletteId } from '../store/bi.model';
import { PublishNodeComponent } from './publish-node.component';
import { PublishStore } from './publish.store';

@Component({
  selector: 'app-publish-dashboard',
  standalone: true,
  imports: [RouterLink, PublishNodeComponent],
  templateUrl: './publish-dashboard.component.html',
  styleUrl: './publish-dashboard.component.scss',
})
export class PublishDashboardComponent {
  readonly publishStore = inject(PublishStore);
  readonly studioStore = inject(BiDashboardStore);

  readonly palettes = BI_COLOR_PALETTES;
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

  onFilterSelect(key: keyof BiFilterState, event: Event) {
    const val = (event.target as HTMLSelectElement).value;
    this.publishStore.updateFilter(key, (key === 'minValue' ? Number(val) : val) as never);
    if (this.showJsonEditor()) this.draftJson.set(this.publishStore.rawJsonText());
  }

  onSearch(event: Event) {
    this.publishStore.updateFilter('search', (event.target as HTMLInputElement).value);
    if (this.showJsonEditor()) this.draftJson.set(this.publishStore.rawJsonText());
  }

  onPaletteChange(event: Event) {
    this.publishStore.setColorPalette((event.target as HTMLSelectElement).value as ColorPaletteId);
    if (this.showJsonEditor()) this.draftJson.set(this.publishStore.rawJsonText());
  }
}
