import { Component, computed, inject, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PublishStore } from '../../publish/publish.store';
import { BiDashboardStore } from '../../store/bi-dashboard.store';
import { BI_COLOR_PALETTES, ColorPaletteId } from '../../store/bi.model';

@Component({
  selector: 'app-layout-toolbar',
  standalone: true,
  templateUrl: './layout-toolbar.component.html',
  styleUrl: './layout-toolbar.component.scss',
})
export class LayoutToolbarComponent {
  readonly store = inject(BiDashboardStore);
  private readonly publishStore = inject(PublishStore);
  private readonly router = inject(Router);
  readonly toggleJson = output<void>();
  readonly saveClicked = output<void>();

  readonly palettes = BI_COLOR_PALETTES;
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
    this.publishStore.publishPayload(payload);
    this.router.navigate(['/publish']);
  }
}
