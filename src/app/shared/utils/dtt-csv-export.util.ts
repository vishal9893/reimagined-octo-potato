import { DttDataRow } from '../../features/filters/dtt-filter.registry';

/**
 * Shared CSV export utility used by both Studio and Published widget cards.
 */
export function exportRowsToCsv(rows: DttDataRow[], columns: string[], fileBaseName: string): void {
  const header = columns.join(',');
  const lines = rows.map((r) =>
    columns.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(',')
  );
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `${slugify(fileBaseName)}.csv`);
}

/**
 * Exports a widget's `<svg>` chart cleanly to PNG, or falls back to a crisp summary SVG card PNG
 * for HTML-rendered charts/tables.
 */
export function exportWidgetAsPng(
  container: HTMLElement | null | undefined,
  fileBaseName: string,
  fallbackTitle?: string
): void {
  if (typeof document === 'undefined' || !container) return;
  const filename = `${slugify(fileBaseName || fallbackTitle || 'widget')}.png`;
  const svg = container.querySelector('svg');

  if (svg) {
    const rect = svg.getBoundingClientRect();
    const width = Math.max(480, Math.round(rect.width * 2));
    const height = Math.max(240, Math.round(rect.height * 2));
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    const serialized = new XMLSerializer().serializeToString(clone);
    renderSvgStringToPng(serialized, width, height, filename);
    return;
  }

  // Fallback for HTML charts / KPI / grids: draw crisp snapshot summary PNG
  const title = (fallbackTitle || fileBaseName || 'DTT Widget').slice(0, 60);
  const previewText = (container.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const cardSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="320">
    <rect width="100%" height="100%" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
    <text x="28" y="48" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#0f172a">${escapeXml(title)}</text>
    <line x1="28" y1="68" x2="772" y2="68" stroke="#e2e8f0" stroke-width="1"/>
    <text x="28" y="112" font-family="system-ui, sans-serif" font-size="15" fill="#475569">${escapeXml(previewText)}</text>
    <text x="28" y="290" font-family="system-ui, sans-serif" font-size="12" fill="#94a3b8">Exported from Superset DTT Studio</text>
  </svg>`;
  renderSvgStringToPng(cardSvg, 800, 320, filename);
}

function renderSvgStringToPng(svgStr: string, width: number, height: number, filename: string): void {
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) triggerBlobDownload(pngBlob, filename);
        URL.revokeObjectURL(url);
      }, 'image/png');
    } else {
      URL.revokeObjectURL(url);
    }
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slugify(text: string): string {
  return text.toLowerCase().trim().replace(/\s+/g, '-') || 'export';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
