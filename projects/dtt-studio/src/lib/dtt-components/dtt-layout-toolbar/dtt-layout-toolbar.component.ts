import { Component, computed, inject, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PublishStore } from '../../dtt-publish/dtt-publish.store';
import { DttDashboardStore } from '../../dtt-store/dtt-dashboard.store';
import { DTT_COLOR_PALETTES, ColorPaletteId } from '../../dtt-store/dtt.model';

@Component({
  selector: 'dtt-layout-toolbar',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dtt-layout-toolbar.component.html',
  styleUrl: './dtt-layout-toolbar.component.scss',
})
export class LayoutToolbarComponent {
  readonly store = inject(DttDashboardStore);
  private readonly publishStore = inject(PublishStore);
  private readonly router = inject(Router);
  readonly toggleJson = output<void>();
  readonly saveClicked = output<void>();

  readonly palettes = DTT_COLOR_PALETTES;
  readonly paletteMenuOpen = signal(false);

  readonly activePalette = computed(
    () => this.palettes.find((p) => p.id === this.store.colorPalette()) ?? this.palettes[0]
  );

  selectPalette(id: ColorPaletteId) {
    this.store.setColorPalette(id);
    this.paletteMenuOpen.set(false);
  }

  publishDashboard() {
    const payload = this.store.saveNow();
    const dashId = this.store.activeDashboardId();
    this.publishStore.publishPayload(payload, dashId ?? undefined);
    this.router.navigate(dashId ? this.store.routeTo('publish', dashId) : this.store.routeTo('publish'));
  }
}
