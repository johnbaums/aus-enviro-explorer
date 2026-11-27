export type ClassificationKind = 'MVG' | 'MVS';
export type TemporalKind = 'extant' | 'pre1750';

export interface NvisDataset {
  id: string;
  label: string;
  shortLabel: string;
  temporal: TemporalKind;
  classification: ClassificationKind;
  serviceName: string;
  layerId: number;
  wmsLayerName: string;
  nameField: 'MVG_NAME' | 'MVS_NAME';
  descriptionField?: 'MVG_COMMON_DESC';
  classificationLabel: string;
}

const REST_BASE =
  'https://gis.environment.gov.au/gispubmap/rest/services/ogc_services';
const WMS_BASE =
  'https://gis.environment.gov.au/gispubmap/services/ogc_services';

export const NVIS_DATASETS: NvisDataset[] = [
  {
    id: 'ext_mvg',
    label: 'Extant Major Vegetation Groups (MVG)',
    shortLabel: 'Extant MVG',
    temporal: 'extant',
    classification: 'MVG',
    serviceName: 'NVIS_ext_mvg',
    layerId: 0,
    wmsLayerName: 'NVIS_ext_mvg',
    nameField: 'MVG_NAME',
    descriptionField: 'MVG_COMMON_DESC',
    classificationLabel: 'Major Vegetation Group',
  },
  {
    id: 'ext_mvs',
    label: 'Extant Major Vegetation Subgroups (MVS)',
    shortLabel: 'Extant MVS',
    temporal: 'extant',
    classification: 'MVS',
    serviceName: 'NVIS_ext_mvs',
    layerId: 0,
    wmsLayerName: 'NVIS_ext_mvs',
    nameField: 'MVS_NAME',
    classificationLabel: 'Major Vegetation Subgroup',
  },
  {
    id: 'pre_mvg',
    label: 'Pre-1750 Major Vegetation Groups (MVG)',
    shortLabel: 'Pre-1750 MVG',
    temporal: 'pre1750',
    classification: 'MVG',
    serviceName: 'NVIS_pre_mvg',
    layerId: 0,
    wmsLayerName: 'NVIS_pre_mvg',
    nameField: 'MVG_NAME',
    descriptionField: 'MVG_COMMON_DESC',
    classificationLabel: 'Major Vegetation Group',
  },
  {
    id: 'pre_mvs',
    label: 'Pre-1750 Major Vegetation Subgroups (MVS)',
    shortLabel: 'Pre-1750 MVS',
    temporal: 'pre1750',
    classification: 'MVS',
    serviceName: 'NVIS_pre_mvs',
    layerId: 0,
    wmsLayerName: 'NVIS_pre_mvs',
    nameField: 'MVS_NAME',
    classificationLabel: 'Major Vegetation Subgroup',
  },
];

export function getRestUrl(dataset: NvisDataset): string {
  return `${REST_BASE}/${dataset.serviceName}/MapServer`;
}

export function getWmsUrl(dataset: NvisDataset): string {
  return `${WMS_BASE}/${dataset.serviceName}/MapServer/WMSServer`;
}

export function getLegendUrl(dataset: NvisDataset): string {
  return `${getWmsUrl(dataset)}?request=GetLegendGraphic&version=1.3.0&format=image/png&layer=${encodeURIComponent(dataset.wmsLayerName)}`;
}

export const DEFAULT_DATASET_ID = 'ext_mvg';

/** Australia-wide starting view (WGS84). */
export const AUSTRALIA_VIEW = {
  centre: [-28.0, 134.0] as [number, number],
  zoom: 4,
};

export const IDENTIFY_TIMEOUT_MS = 15000;

export const NVIS_ATTRIBUTION =
  'NVIS 7.0 © Commonwealth of Australia (DCCEEW), CC BY 4.0';

export const BASEMAPS = {
  osm: {
    id: 'osm',
    label: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  },
  satellite: {
    id: 'satellite',
    label: 'Satellite',
    // Esri World Imagery — publicly accessible, no API key required.
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxZoom: 19,
  },
} as const;

export type BasemapId = keyof typeof BASEMAPS;
