import { DttDataRow } from '../dtt-registries/dtt-filter.registry';

/**
 * Shared CSV export utility used by both Studio and Published widget cards.
 */
export function exportRowsToCsv(rows: DttDataRow[], columns: string[], fileBaseName: string): void {
  const header = columns.join(',');
  const lines = rows.map((r) =>
    columns.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(',')
  );
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileBaseName.toLowerCase().replace(/\s+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
