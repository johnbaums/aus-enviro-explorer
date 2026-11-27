import type { LatLng, Map as LeafletMap } from 'leaflet';
import L from 'leaflet';
import type { DatasetDefinition, IdentifyResult } from '../types';
import {
  attributesToMap,
  isNoDataValue,
  pickField,
} from './attrs';
import {
  buildSuccess,
  fetchWithTimeout,
  projectBounds,
  toErrorResult,
} from './common';

interface ArcGisMapIdentifyResponse {
  results?: Array<{
    attributes?: Record<string, string | number | null>;
  }>;
  error?: { message?: string };
}

export async function identifyMapServer(
  map: LeafletMap,
  latlng: LatLng,
  dataset: DatasetDefinition,
  signal?: AbortSignal,
): Promise<IdentifyResult> {
  const point = L.CRS.EPSG3857.project(latlng);
  const extent = projectBounds(map);
  const size = map.getSize();
  const layerId = dataset.layerId ?? 0;

  const params = new URLSearchParams({
    f: 'json',
    geometry: JSON.stringify({ x: point.x, y: point.y }),
    geometryType: 'esriGeometryPoint',
    sr: '3857',
    layers: `all:${layerId}`,
    tolerance: '0',
    mapExtent: `${extent.xmin},${extent.ymin},${extent.xmax},${extent.ymax}`,
    imageDisplay: `${Math.round(size.x)},${Math.round(size.y)},96`,
    returnGeometry: 'false',
    returnFieldName: 'false',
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

    const data = (await response.json()) as ArcGisMapIdentifyResponse;
    if (data.error?.message) {
      return {
        status: 'error',
        message: data.error.message,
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
    const pixelValue = pickField(attrs, ['PIXEL_VALUE', 'VALUE', 'PIXELVALUE']);
    if (isNoDataValue(pixelValue, dataset.noDataValues)) {
      return {
        status: 'empty',
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    const named = pickField(attrs, dataset.titleKeys);
    if (named && named.toLowerCase().includes('nodata')) {
      return {
        status: 'empty',
        lat: latlng.lat,
        lng: latlng.lng,
        dataset,
      };
    }

    return buildSuccess(dataset, latlng, attrs, pixelValue);
  } catch (error) {
    return toErrorResult(error, latlng, dataset, signal);
  }
}
