export type ColorPaletteId =
  | 'superset'
  | 'ocean'
  | 'sunset'
  | 'forest'
  | 'royal'
  | 'monochrome';

export interface DttColorPalette {
  id: ColorPaletteId;
  name: string;
  colors: string[];
}

/**
 * Single source of truth for dashboard & widget color palettes.
 * Add a new palette object here to expose it across Studio, Publish, and Builders.
 */
export const DTT_COLOR_PALETTES: DttColorPalette[] = [
  { id: 'superset', name: 'Superset Classic', colors: ['#20a7c9', '#7c3aed', '#059669', '#f59e0b', '#ec4899', '#14b8a6'] },
  { id: 'ocean', name: 'Ocean Breeze', colors: ['#0284c7', '#06b6d4', '#3b82f6', '#6366f1', '#0ea5e9', '#14b8a6'] },
  { id: 'sunset', name: 'Sunset Coral', colors: ['#f97316', '#ef4444', '#eab308', '#ec4899', '#f59e0b', '#fb7185'] },
  { id: 'forest', name: 'Emerald Forest', colors: ['#059669', '#10b981', '#84cc16', '#0d9488', '#22c55e', '#14b8a6'] },
  { id: 'royal', name: 'Royal Violet', colors: ['#7c3aed', '#a855f7', '#ec4899', '#6366f1', '#8b5cf6', '#d946ef'] },
  { id: 'monochrome', name: 'Slate Monochrome', colors: ['#334155', '#475569', '#64748b', '#94a3b8', '#0f172a', '#cbd5e1'] },
];

export function isValidPaletteId(value: unknown): value is ColorPaletteId {
  return typeof value === 'string' && DTT_COLOR_PALETTES.some((p) => p.id === value);
}

export function getPaletteColors(paletteId?: string): string[] {
  return (DTT_COLOR_PALETTES.find((p) => p.id === paletteId) ?? DTT_COLOR_PALETTES[0]).colors;
}

export function applyPaletteCssVars(paletteId?: string): void {
  if (typeof document === 'undefined') return;
  const colors = getPaletteColors(paletteId);
  const root = document.documentElement.style;
  root.setProperty('--chart-1', colors[0]);
  root.setProperty('--chart-2', colors[1]);
  root.setProperty('--chart-3', colors[2]);
  root.setProperty('--chart-4', colors[3]);
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(32, 167, 201, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
