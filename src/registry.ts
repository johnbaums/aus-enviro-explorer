import type {
  DatasetCollection,
  DatasetDefinition,
  DatasetGroup,
} from './types';

export const COLLECTIONS: DatasetCollection[] = [
  {
    id: 'vegetation',
    label: 'Vegetation',
    description: 'National Vegetation Information System (NVIS) products.',
  },
  {
    id: 'landuse',
    label: 'Land use',
    description:
      'Catchment Scale Land Use of Australia (CLUM) and related ABARES products.',
  },
];

export const GROUPS: DatasetGroup[] = [
  {
    id: 'nvis-extant',
    collectionId: 'vegetation',
    label: 'NVIS 7.0 · Extant vegetation',
  },
  {
    id: 'nvis-pre1750',
    collectionId: 'vegetation',
    label: 'NVIS 7.0 · Pre-1750 vegetation',
  },
  {
    id: 'clum-2023',
    collectionId: 'landuse',
    label: 'CLUM 2023 v2',
  },
];

const NVIS_REST =
  'https://gis.environment.gov.au/gispubmap/rest/services/ogc_services';
const NVIS_WMS =
  'https://gis.environment.gov.au/gispubmap/services/ogc_services';
const CLUM_REST =
  'https://di-daa.img.arcgis.com/arcgis/rest/services/Land_and_vegetation';
const CLUM_WMS =
  'https://di-daa.img.arcgis.com/arcgis/services/Land_and_vegetation';

const NVIS_ATTRIBUTION =
  'NVIS 7.0 © Commonwealth of Australia (DCCEEW), CC BY 4.0';
const CLUM_ATTRIBUTION =
  'CLUM 2023 v2 © Commonwealth of Australia (ABARES / DAFF), CC BY 4.0';

const CLUM_LIMITATIONS =
  'CLUM is a mosaic of state and territory land-use mapping (source dates roughly 2008–2023; scales roughly 1:5,000–1:250,000). It shows the dominant land use at a location and is not recommended for national land-use statistics or change analysis.';

const CLUM_CITATION =
  'ABARES 2024, Catchment Scale Land Use of Australia – Update December 2023 version 2, Australian Bureau of Agricultural and Resource Economics and Sciences, Canberra, June. CC BY 4.0. DOI: 10.25814/2w2p-ph98.';

const CLUM_METADATA_URL =
  'https://www.agriculture.gov.au/abares/aclump/land-use/catchment-scale-land-use-and-commodities-update-2023';

function nvisDataset({
  serviceName,
  ...partial
}: Pick<
  DatasetDefinition,
  | 'id'
  | 'groupId'
  | 'label'
  | 'shortLabel'
  | 'statusPill'
  | 'titleKeys'
  | 'popupFields'
> & { serviceName: string }): DatasetDefinition {
  return {
    ...partial,
    collectionId: 'vegetation',
    version: 'NVIS 7.0',
    organisation: 'DCCEEW',
    description:
      'National Vegetation Information System Version 7.0 major vegetation classification raster.',
    metadataUrl:
      'https://www.dcceew.gov.au/environment/land/native-vegetation/national-vegetation-information-system',
    serviceType: 'mapServer',
    restUrl: `${NVIS_REST}/${serviceName}/MapServer`,
    wmsUrl: `${NVIS_WMS}/${serviceName}/MapServer/WMSServer`,
    wmsLayerName: serviceName,
    layerId: 0,
    attribution: NVIS_ATTRIBUTION,
    emptyMessage:
      'No NVIS classification at this location (outside extent or NoData).',
    legend: { type: 'wms' },
  };
}

function clumDataset({
  serviceName,
  ...partial
}: Pick<
  DatasetDefinition,
  | 'id'
  | 'label'
  | 'shortLabel'
  | 'description'
  | 'titleKeys'
  | 'popupFields'
> & { serviceName: string }): DatasetDefinition {
  return {
    ...partial,
    collectionId: 'landuse',
    groupId: 'clum-2023',
    version: 'CLUM 2023 v2',
    organisation: 'ABARES / DAFF',
    limitations: CLUM_LIMITATIONS,
    metadataUrl: CLUM_METADATA_URL,
    citation: CLUM_CITATION,
    serviceType: 'imageServer',
    restUrl: `${CLUM_REST}/${serviceName}/ImageServer`,
    wmsUrl: `${CLUM_WMS}/${serviceName}/ImageServer/WMSServer`,
    wmsLayerName: serviceName,
    attribution: CLUM_ATTRIBUTION,
    statusPill: {
      text: 'Land use · CLUM 2023 v2',
      className: 'landuse',
    },
    emptyMessage:
      'No CLUM classification at this location (outside extent or NoData).',
    legend: { type: 'imageServer' },
    noDataValues: ['65535', '-2147483647'],
  };
}

export const DATASETS: DatasetDefinition[] = [
  nvisDataset({
    id: 'nvis-ext-mvg',
    groupId: 'nvis-extant',
    label: 'Major Vegetation Groups',
    shortLabel: 'Extant MVG',
    serviceName: 'NVIS_ext_mvg',
    statusPill: { text: 'Extant (present-day)', className: 'extant' },
    titleKeys: ['MVG_NAME'],
    popupFields: [
      { label: 'Major Vegetation Group', keys: ['MVG_NAME'] },
      { label: 'Description', keys: ['MVG_COMMON_DESC'] },
      { label: 'Raster value', keys: ['PIXEL_VALUE', 'VALUE'] },
    ],
  }),
  nvisDataset({
    id: 'nvis-ext-mvs',
    groupId: 'nvis-extant',
    label: 'Major Vegetation Subgroups',
    shortLabel: 'Extant MVS',
    serviceName: 'NVIS_ext_mvs',
    statusPill: { text: 'Extant (present-day)', className: 'extant' },
    titleKeys: ['MVS_NAME'],
    popupFields: [
      { label: 'Major Vegetation Subgroup', keys: ['MVS_NAME'] },
      { label: 'Raster value', keys: ['PIXEL_VALUE', 'VALUE'] },
    ],
  }),
  nvisDataset({
    id: 'nvis-pre-mvg',
    groupId: 'nvis-pre1750',
    label: 'Major Vegetation Groups',
    shortLabel: 'Pre-1750 MVG',
    serviceName: 'NVIS_pre_mvg',
    statusPill: { text: 'Pre-1750 (pre-European)', className: 'pre1750' },
    titleKeys: ['MVG_NAME'],
    popupFields: [
      { label: 'Major Vegetation Group', keys: ['MVG_NAME'] },
      { label: 'Description', keys: ['MVG_COMMON_DESC'] },
      { label: 'Raster value', keys: ['PIXEL_VALUE', 'VALUE'] },
    ],
  }),
  nvisDataset({
    id: 'nvis-pre-mvs',
    groupId: 'nvis-pre1750',
    label: 'Major Vegetation Subgroups',
    shortLabel: 'Pre-1750 MVS',
    serviceName: 'NVIS_pre_mvs',
    statusPill: { text: 'Pre-1750 (pre-European)', className: 'pre1750' },
    titleKeys: ['MVS_NAME'],
    popupFields: [
      { label: 'Major Vegetation Subgroup', keys: ['MVS_NAME'] },
      { label: 'Raster value', keys: ['PIXEL_VALUE', 'VALUE'] },
    ],
  }),
  clumDataset({
    id: 'clum-secondary',
    label: 'Secondary classification',
    shortLabel: 'CLUM Secondary',
    serviceName: 'Catchment_Scale_Land_Use_Secondary',
    description:
      'CLUM secondary ALUM classes (Version 8), with related hierarchy attributes from the clicked cell.',
    titleKeys: ['LABEL', 'SECV8', 'SIMP'],
    popupFields: [
      { label: 'Secondary class', keys: ['LABEL', 'SECV8'] },
      { label: 'Tertiary (ALUM)', keys: ['TERTV8'] },
      { label: 'Primary (ALUM)', keys: ['PRIMV8'] },
      { label: 'Simplified class', keys: ['SIMP'] },
      { label: 'Agricultural industry', keys: ['AGIND'] },
      { label: 'ALUM code', keys: ['LUV8N', 'VALUE', 'PIXEL_VALUE'] },
    ],
  }),
];

export const DEFAULT_DATASET_ID = 'nvis-ext-mvg';

export function getDataset(id: string): DatasetDefinition | undefined {
  return DATASETS.find((dataset) => dataset.id === id);
}

export function getGroup(id: string): DatasetGroup | undefined {
  return GROUPS.find((group) => group.id === id);
}

export function getCollection(id: string): DatasetCollection | undefined {
  return COLLECTIONS.find((collection) => collection.id === id);
}

/** Australia-wide starting view (WGS84). */
export const AUSTRALIA_VIEW = {
  centre: [-28.0, 134.0] as [number, number],
  zoom: 4,
};

export const IDENTIFY_TIMEOUT_MS = 15000;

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
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxZoom: 19,
  },
} as const;

export type BasemapId = keyof typeof BASEMAPS;
