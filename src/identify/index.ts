import type { LatLng, Map as LeafletMap } from 'leaflet';
import type { DatasetDefinition, IdentifyResult } from '../types';
import { identifyImageServer } from './imageServer';
import { identifyMapServer } from './mapServer';

export { formatCoordinate } from './attrs';
export type { IdentifyResult } from '../types';

export async function identifyAtPoint(
  map: LeafletMap,
  latlng: LatLng,
  dataset: DatasetDefinition,
  signal?: AbortSignal,
): Promise<IdentifyResult> {
  if (dataset.serviceType === 'imageServer') {
    return identifyImageServer(map, latlng, dataset, signal);
  }
  return identifyMapServer(map, latlng, dataset, signal);
}
