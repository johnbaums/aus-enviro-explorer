import type { LatLng, Map as LeafletMap } from 'leaflet';
import L from 'leaflet';
import type { DatasetDefinition, IdentifyResult } from '../types';
import { isNoDataValue } from './attrs';
import {
  buildSuccess,
  fetchWithTimeout,
  toErrorResult,
} from './common';
import { getRasterAttributeLookup } from './ratCache';

interface ArcGisImageIdentifyResponse {
  value?: string | number | null;
  error?: { message?: string };
}

export async function identifyImageServer(
  _map: LeafletMap,
  latlng: LatLng,
  dataset: DatasetDefinition,
  signal?: AbortSignal,
): Promise<IdentifyResult> {
  const point = L.CRS.EPSG3857.project(latlng);

  const params = new URLSearchParams({
    f: 'json',
    geometry: JSON.stringify({ x: point.x, y: point.y }),
    geometryType: 'esriGeometryPoint',
    sr: '3857',
    returnGeometry: 'false',
    returnCatalogItems: 'false',
  });

  const url = `${dataset.restUrl}/identify?${params.toString()}`;

  try {
    const response = await fetchWithTimeout(url, signal);
    if (!response.ok) {
      return {
        status: 'error',
        message: `Identify request failed (${response.status})`,
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    const data = (await response.json()) as ArcGisImageIdentifyResponse;
    if (data.error?.message) {
      return {
        status: 'error',
        message: data.error.message,
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    const pixelValue =
      data.value === null || data.value === undefined
        ? null
        : String(data.value);

    if (isNoDataValue(pixelValue, dataset.noDataValues)) {
      return {
        status: 'empty',
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    const rat = await getRasterAttributeLookup(dataset.restUrl, signal);
    const attrs = rat.byValue.get(pixelValue ?? '');
    if (!attrs) {
      // Pixel exists but no RAT row — still report the raw value.
      return buildSuccess(
        dataset,
        latlng,
        { VALUE: pixelValue ?? '', PIXEL_VALUE: pixelValue ?? '' },
        pixelValue,
      );
    }

    return buildSuccess(dataset, latlng, attrs, pixelValue);
  } catch (error) {
    return toErrorResult(error, latlng, dataset, signal);
  }
}
