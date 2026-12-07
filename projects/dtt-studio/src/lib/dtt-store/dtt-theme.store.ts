import { Injectable, inject, signal } from '@angular/core';
import { DTT_STUDIO_CONFIG, getDttStorageKey } from 'dtt-studio/config';
import {
  ColorPaletteId,
  DTT_COLOR_PALETTES,
  applyPaletteCssVars,
  isValidPaletteId,
} from './dtt.model';

export type DttThemeMode = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class DttThemeStore {
  private readonly config = inject(DTT_STUDIO_CONFIG);

  readonly theme = signal<DttThemeMode>(this.readInitialTheme());
  readonly colorPalette = signal<ColorPaletteId>(this.readInitialPalette());

  constructor() {
    if (this.config.applyRootThemeVars && typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', this.theme());
      applyPaletteCssVars(this.colorPalette());
    }
  }

  toggleTheme(): DttThemeMode {
    const next: DttThemeMode = this.theme() === 'light' ? 'dark' : 'light';
    this.theme.set(next);
    if (this.config.applyRootThemeVars && typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getDttStorageKey(this.config, 'theme'), next);
    }
    return next;
  }

  setColorPalette(paletteId: ColorPaletteId): void {
    this.colorPalette.set(paletteId);
    if (this.config.applyRootThemeVars) {
      applyPaletteCssVars(paletteId);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getDttStorageKey(this.config, 'palette_v1'), paletteId);
    }
  }

  applyWorkspacePalette(paletteId?: ColorPaletteId): void {
    if (paletteId && DTT_COLOR_PALETTES.some((p) => p.id === paletteId)) {
      this.colorPalette.set(paletteId);
      if (this.config.applyRootThemeVars) {
        applyPaletteCssVars(paletteId);
      }
    }
  }

  private readInitialTheme(): DttThemeMode {
    if (typeof localStorage === 'undefined') return this.config.defaultTheme;
    const saved = localStorage.getItem(getDttStorageKey(this.config, 'theme'));
    if (saved === 'dark' || saved === 'light') return saved;
    return this.config.defaultTheme;
  }

  private readInitialPalette(): ColorPaletteId {
    if (typeof localStorage === 'undefined') return this.config.defaultPalette as ColorPaletteId;
    const saved = localStorage.getItem(getDttStorageKey(this.config, 'palette_v1'));
    return isValidPaletteId(saved)
      ? saved
      : (isValidPaletteId(this.config.defaultPalette) ? this.config.defaultPalette : 'superset');
  }
}
