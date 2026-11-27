export function normaliseKey(key: string): string {
  // Identify / RAT keys may arrive as "Raster.MVG_NAME" or "Pixel Value".
  const withoutPrefix = key.includes('.')
    ? key.slice(key.lastIndexOf('.') + 1)
    : key;
  return withoutPrefix.trim().toUpperCase().replace(/\s+/g, '_');
}

export function attributesToMap(
  attributes: Record<string, string | number | null | undefined> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!attributes) return out;
  for (const [key, value] of Object.entries(attributes)) {
    if (value === null || value === undefined) continue;
    out[normaliseKey(key)] = String(value);
  }
  return out;
}

export function pickField(
  attrs: Record<string, string>,
  candidates: string[],
): string | null {
  for (const candidate of candidates) {
    const value = attrs[candidate.toUpperCase()];
    if (value !== undefined && value !== '' && value.toLowerCase() !== 'null') {
      return value;
    }
  }
  return null;
}

export function isNoDataValue(
  pixelValue: string | null,
  extra: string[] = [],
): boolean {
  if (pixelValue === null) return true;
  const normalised = pixelValue.trim().toLowerCase();
  const defaults = [
    '',
    'nodata',
    'no data',
    'null',
    'nan',
    '-9999',
    '-3.4028235e+38',
  ];
  return (
    defaults.includes(normalised) ||
    extra.map((v) => v.toLowerCase()).includes(normalised)
  );
}

export function formatCoordinate(value: number, digits = 5): string {
  return value.toFixed(digits);
}
