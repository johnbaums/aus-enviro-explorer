import { attributesToMap } from './attrs';

interface RatTable {
  byValue: Map<string, Record<string, string>>;
}

const cache = new Map<string, Promise<RatTable>>();

interface RatResponse {
  features?: Array<{
    attributes?: Record<string, string | number | null>;
  }>;
  error?: { message?: string };
}

/**
 * Fetch and cache an ImageServer raster attribute table, keyed by Value.
 */
export function getRasterAttributeLookup(
  restUrl: string,
  signal?: AbortSignal,
): Promise<RatTable> {
  const existing = cache.get(restUrl);
  if (existing) return existing;

  const promise = (async () => {
    const response = await fetch(`${restUrl}/rasterAttributeTable?f=pjson`, {
      signal,
      credentials: 'omit',
    });
    if (!response.ok) {
      throw new Error(`Raster attribute table request failed (${response.status})`);
    }
    const data = (await response.json()) as RatResponse;
    if (data.error?.message) {
      throw new Error(data.error.message);
    }

    const byValue = new Map<string, Record<string, string>>();
    for (const feature of data.features ?? []) {
      const attrs = attributesToMap(feature.attributes);
      const value = attrs.VALUE ?? attrs.PIXEL_VALUE;
      if (value !== undefined) {
        byValue.set(value, attrs);
      }
    }
    return { byValue };
  })().catch((error) => {
    cache.delete(restUrl);
    throw error;
  });

  cache.set(restUrl, promise);
  return promise;
}
