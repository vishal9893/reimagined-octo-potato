import { Injectable, signal } from '@angular/core';
import {
  ColorPaletteId,
  DTT_COLOR_PALETTES,
  applyPaletteCssVars,
  isValidPaletteId,
} from '../models/dtt.model';
import { DTT_STORAGE_KEYS } from '../models/dtt-storage.config';

export type DttThemeMode = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class DttThemeStore {
  readonly theme = signal<DttThemeMode>(this.readInitialTheme());
  readonly colorPalette = signal<ColorPaletteId>(this.readInitialPalette());

  constructor() {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', this.theme());
      applyPaletteCssVars(this.colorPalette());
    }
  }

  toggleTheme(): DttThemeMode {
    const next: DttThemeMode = this.theme() === 'light' ? 'dark' : 'light';
    this.theme.set(next);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DTT_STORAGE_KEYS.theme, next);
    }
    return next;
  }

  setColorPalette(paletteId: ColorPaletteId): void {
    this.colorPalette.set(paletteId);
    applyPaletteCssVars(paletteId);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DTT_STORAGE_KEYS.palette, paletteId);
    }
  }

  applyWorkspacePalette(paletteId?: ColorPaletteId): void {
    if (paletteId && DTT_COLOR_PALETTES.some((p) => p.id === paletteId)) {
      this.colorPalette.set(paletteId);
      applyPaletteCssVars(paletteId);
    }
  }

  private readInitialTheme(): DttThemeMode {
    if (typeof localStorage === 'undefined') return 'light';
    return localStorage.getItem(DTT_STORAGE_KEYS.theme) === 'dark' ? 'dark' : 'light';
  }

  private readInitialPalette(): ColorPaletteId {
    if (typeof localStorage === 'undefined') return 'superset';
    const saved = localStorage.getItem(DTT_STORAGE_KEYS.palette);
    return isValidPaletteId(saved) ? saved : 'superset';
  }
}
