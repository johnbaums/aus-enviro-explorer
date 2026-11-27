export type ServiceType = 'mapServer' | 'imageServer';
export type CollectionId = 'vegetation' | 'landuse';

export interface PopupFieldSpec {
  /** Display label in the popup. */
  label: string;
  /** Attribute keys to try, in order (already normalised to UPPER_SNAKE). */
  keys: string[];
}

export interface DatasetCollection {
  id: CollectionId;
  label: string;
  description: string;
}

export interface DatasetGroup {
  id: string;
  collectionId: CollectionId;
  label: string;
}

export type LegendConfig =
  | { type: 'wms' }
  | { type: 'imageServer' };

export interface DatasetDefinition {
  id: string;
  collectionId: CollectionId;
  /** Optional subgroup used for optgroup labels in the selector. */
  groupId: string;
  label: string;
  shortLabel: string;
  version: string;
  organisation: string;
  description: string;
  limitations?: string;
  metadataUrl?: string;
  citation?: string;
  serviceType: ServiceType;
  restUrl: string;
  wmsUrl: string;
  wmsLayerName: string;
  /** MapServer layer id used by Identify. */
  layerId?: number;
  attribution: string;
  statusPill: {
    text: string;
    className: string;
  };
  emptyMessage: string;
  /** Attribute keys used for the popup title. */
  titleKeys: string[];
  popupFields: PopupFieldSpec[];
  legend: LegendConfig;
  /** Extra pixel values treated as NoData (beyond service defaults). */
  noDataValues?: string[];
}

export interface IdentifySuccess {
  status: 'ok';
  pixelValue: string | null;
  title: string | null;
  fields: Array<{ label: string; value: string }>;
  rawAttributes: Record<string, string>;
  lat: number;
  lng: number;
  dataset: DatasetDefinition;
}

export interface IdentifyEmpty {
  status: 'empty';
  lat: number;
  lng: number;
  dataset: DatasetDefinition;
}

export interface IdentifyError {
  status: 'error';
  message: string;
  lat: number;
  lng: number;
  dataset: DatasetDefinition;
}

export type IdentifyResult = IdentifySuccess | IdentifyEmpty | IdentifyError;
