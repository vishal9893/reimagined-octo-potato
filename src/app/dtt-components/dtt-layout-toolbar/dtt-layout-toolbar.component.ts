import { Component, HostListener, computed, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DttPublishStore } from '../../dtt-publish/dtt-publish.store';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import { AUTO_REFRESH_OPTIONS, DTT_COLOR_PALETTES, ColorPaletteId } from '../../dtt-store/dtt.model';

@Component({
  selector: 'dtt-layout-toolbar',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dtt-layout-toolbar.component.html',
  styleUrl: './dtt-layout-toolbar.component.scss',
})
export class DttLayoutToolbarComponent {
  readonly store = inject(DttDashboardStore);
  private readonly publishStore = inject(DttPublishStore);
  private readonly router = inject(Router);
  readonly createMode = input<boolean>(false);
  readonly toggleJson = output<void>();
  readonly saveClicked = output<void>();
  readonly sampleClicked = output<void>();

  readonly palettes = DTT_COLOR_PALETTES;
  readonly refreshOptions = AUTO_REFRESH_OPTIONS;
  readonly paletteMenuOpen = signal(false);
  readonly moreMenuOpen = signal(false);
  readonly editingDashTitle = signal(false);
  readonly showVersionsModal = signal(false);
  readonly versionLabel = signal('');

  commitDashboardRename(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.store.renameActiveDashboard(val);
    this.editingDashTitle.set(false);
  }

  @HostListener('document:click')
  onDocumentClick() {
    this.paletteMenuOpen.set(false);
    this.moreMenuOpen.set(false);
  }

  toggleMoreMenu(event: Event) {
    event.stopPropagation();
    this.moreMenuOpen.update((v) => !v);
    this.paletteMenuOpen.set(false);
  }

  togglePaletteMenu(event: Event) {
    event.stopPropagation();
    this.paletteMenuOpen.update((v) => !v);
    this.moreMenuOpen.set(false);
  }

  readonly activePalette = computed(
    () => this.palettes.find((p) => p.id === this.store.colorPalette()) ?? this.palettes[0]
  );

  selectPalette(id: ColorPaletteId) {
    this.store.setColorPalette(id);
    this.paletteMenuOpen.set(false);
  }

  publishDashboard() {
    this.moreMenuOpen.set(false);
    const payload = this.store.saveNow();
    const dashId = this.store.activeDashboardId();
    this.publishStore.publishPayload(payload, dashId ?? undefined);
    this.router.navigate(dashId ? ['/publish', dashId] : ['/publish']);
  }

  openVersionsModal() {
    this.moreMenuOpen.set(false);
    this.showVersionsModal.set(true);
  }

  onAutoRefreshChange(event: Event) {
    this.store.setAutoRefresh(Number((event.target as HTMLSelectElement).value));
  }

  saveVersion() {
    this.store.saveVersionSnapshot(this.versionLabel());
    this.versionLabel.set('');
  }

  restoreVersion(versionId: string) {
    if (this.store.restoreVersionSnapshot(versionId)) {
      this.showVersionsModal.set(false);
    }
  }

  printDashboard() {
    if (typeof window !== 'undefined') window.print();
  }
}
