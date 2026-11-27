import type { LatLng, Map as LeafletMap } from 'leaflet';
import L from 'leaflet';
import {
  getRestUrl,
  IDENTIFY_TIMEOUT_MS,
  type NvisDataset,
} from './config';

export interface IdentifySuccess {
  status: 'ok';
  pixelValue: string | null;
  classificationName: string | null;
  description: string | null;
  rawAttributes: Record<string, string>;
  lat: number;
  lng: number;
  dataset: NvisDataset;
}

export interface IdentifyEmpty {
  status: 'empty';
  lat: number;
  lng: number;
  dataset: NvisDataset;
}

export interface IdentifyError {
  status: 'error';
  message: string;
  lat: number;
  lng: number;
  dataset: NvisDataset;
}

export type IdentifyResult = IdentifySuccess | IdentifyEmpty | IdentifyError;

interface ArcGisIdentifyResponse {
  results?: Array<{
    layerId: number;
    layerName: string;
    attributes?: Record<string, string | number | null>;
  }>;
  error?: {
    code: number;
    message: string;
  };
}

function projectBounds(map: LeafletMap): {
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

function normaliseKey(key: string): string {
  // Identify returns keys such as "Raster.MVG_NAME" and "UniqueValue.Pixel Value".
  const withoutPrefix = key.includes('.') ? key.slice(key.lastIndexOf('.') + 1) : key;
  return withoutPrefix.trim().toUpperCase().replace(/\s+/g, '_');
}

function attributesToMap(
  attributes: Record<string, string | number | null> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!attributes) return out;
  for (const [key, value] of Object.entries(attributes)) {
    if (value === null || value === undefined) continue;
    out[normaliseKey(key)] = String(value);
  }
  return out;
}

function pickField(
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

function isNoData(attrs: Record<string, string>, pixelValue: string | null): boolean {
  if (pixelValue === null) return true;
  const normalised = pixelValue.trim().toLowerCase();
  if (
    normalised === '' ||
    normalised === 'nodata' ||
    normalised === 'no data' ||
    normalised === 'null' ||
    normalised === '-9999' ||
    normalised === '-3.4028235e+38'
  ) {
    return true;
  }

  const name = pickField(attrs, ['MVG_NAME', 'MVS_NAME']);
  if (!name) return true;
  const nameLower = name.toLowerCase();
  return nameLower.includes('nodata') || nameLower === 'no data';
}

export async function identifyAtPoint(
  map: LeafletMap,
  latlng: LatLng,
  dataset: NvisDataset,
  signal?: AbortSignal,
): Promise<IdentifyResult> {
  const point = L.CRS.EPSG3857.project(latlng);
  const extent = projectBounds(map);
  const size = map.getSize();

  const params = new URLSearchParams({
    f: 'json',
    geometry: JSON.stringify({ x: point.x, y: point.y }),
    geometryType: 'esriGeometryPoint',
    sr: '3857',
    layers: `all:${dataset.layerId}`,
    tolerance: '0',
    mapExtent: `${extent.xmin},${extent.ymin},${extent.xmax},${extent.ymax}`,
    imageDisplay: `${Math.round(size.x)},${Math.round(size.y)},96`,
    returnGeometry: 'false',
    returnFieldName: 'false',
  });

  const url = `${getRestUrl(dataset)}/identify?${params.toString()}`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    IDENTIFY_TIMEOUT_MS,
  );

  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
    });

    if (!response.ok) {
      return {
        status: 'error',
        message: `Identify request failed (${response.status})`,
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    const data = (await response.json()) as ArcGisIdentifyResponse;

    if (data.error) {
      return {
        status: 'error',
        message: data.error.message || 'Identify service error',
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    const first = data.results?.[0];
    if (!first) {
      return {
        status: 'empty',
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    const attrs = attributesToMap(first.attributes);
    const pixelValue = pickField(attrs, [
      'PIXEL_VALUE',
      'VALUE',
      'PIXELVALUE',
    ]);

    if (isNoData(attrs, pixelValue)) {
      return {
        status: 'empty',
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    return {
      status: 'ok',
      pixelValue,
      classificationName: pickField(attrs, [dataset.nameField, 'MVG_NAME', 'MVS_NAME']),
      description: dataset.descriptionField
        ? pickField(attrs, [dataset.descriptionField, 'MVG_COMMON_DESC'])
        : null,
      rawAttributes: attrs,
      lat: latlng.lat,
      lng: latlng.lng,
      dataset,
    };
  } catch (error) {
    const aborted =
      (error instanceof DOMException && error.name === 'AbortError') ||
      signal?.aborted;

    return {
      status: 'error',
      message: aborted
        ? signal?.aborted
          ? 'Request cancelled'
          : 'Request timed out — the NVIS service did not respond in time'
        : error instanceof Error
          ? error.message
          : 'Network error while querying NVIS',
      lat: latlng.lat,
      lng: latlng.lng,
      dataset,
    };
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onAbort);
  }
}

export function formatCoordinate(value: number, digits = 5): string {
  return value.toFixed(digits);
}
