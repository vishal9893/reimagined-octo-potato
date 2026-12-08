/**
 * Generates a unique identifier with an optional prefix and token length.
 * Uses `crypto.randomUUID()` when available and falls back safely in non-secure contexts.
 *
 * Examples:
 * - `generateId()` -> full UUID (e.g. for virtual datasets)
 * - `generateId('dash')` -> `'dash-a1b2c3d4'`
 * - `generateId('custom', 6)` -> `'custom-a1b2c3'`
 */
export function generateId(prefix?: string, length = 8): string {
  const hasCryptoUuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function';

  if (!prefix) {
    return hasCryptoUuid
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  const token = hasCryptoUuid
    ? crypto.randomUUID().replace(/-/g, '')
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

  return `${prefix}-${token.slice(0, length)}`;
}
