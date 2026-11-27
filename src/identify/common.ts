import type { LatLng, Map as LeafletMap } from 'leaflet';
import L from 'leaflet';
import { IDENTIFY_TIMEOUT_MS } from '../registry';
import type { DatasetDefinition, IdentifyResult, IdentifySuccess } from '../types';
import { pickField } from './attrs';

export function projectBounds(map: LeafletMap): {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
} {
  const bounds = map.getBounds();
  const sw = L.CRS.EPSG3857.project(bounds.getSouthWest());
  const ne = L.CRS.EPSG3857.project(bounds.getNorthEast());
  return {
    xmin: sw.x,
    ymin: sw.y,
    xmax: ne.x,
    ymax: ne.y,
  };
}

export function buildSuccess(
  dataset: DatasetDefinition,
  latlng: LatLng,
  attrs: Record<string, string>,
  pixelValue: string | null,
): IdentifySuccess {
  const fields = dataset.popupFields
    .map((field) => {
      const value = pickField(attrs, field.keys);
      return value ? { label: field.label, value } : null;
    })
    .filter((row): row is { label: string; value: string } => row !== null);

  return {
    status: 'ok',
    pixelValue,
    title: pickField(attrs, dataset.titleKeys),
    fields,
    rawAttributes: attrs,
    lat: latlng.lat,
    lng: latlng.lng,
    dataset,
  };
}

export async function fetchWithTimeout(
  url: string,
  signal?: AbortSignal,
  timeoutMs = IDENTIFY_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    return await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
    });
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onAbort);
  }
}

export function toErrorResult(
  error: unknown,
  latlng: LatLng,
  dataset: DatasetDefinition,
  signal?: AbortSignal,
): IdentifyResult {
  const aborted =
    (error instanceof DOMException && error.name === 'AbortError') ||
    signal?.aborted;

  return {
    status: 'error',
    message: aborted
      ? signal?.aborted
        ? 'Request cancelled'
        : 'Request timed out — the service did not respond in time'
      : error instanceof Error
        ? error.message
        : 'Network error while querying the service',
    lat: latlng.lat,
    lng: latlng.lng,
    dataset,
  };
}
