// Geographic coordinate in GeoJSON order
export type SharedTrackPosition = [longitude: number, latitude: number];

// Routes sharing the same display color
export interface SharedTrackColorGroup {
  color: string;
  routeIds: string[];
}

// Shared track feature properties
export interface SharedTrackProperties {
  routeIds: string[];

  routeCount: number;

  colors: string[];

  colorGroups: SharedTrackColorGroup[];

  colorCount: number;

  segmentCount: number;

  isShared: boolean;

  isMultiColor: boolean;
}

// Continuous geographic track geometry
export interface SharedTrackLineString {
  type: "LineString";

  coordinates: SharedTrackPosition[];
}

// Individual shared track feature
export interface SharedTrackFeature {
  type: "Feature";

  id: string;

  properties: SharedTrackProperties;

  geometry: SharedTrackLineString;
}

// Complete shared track network
export interface SharedTrackFeatureCollection {
  type: "FeatureCollection";

  features: SharedTrackFeature[];
}

// Shared track data source and generation metadata
export interface SharedTrackSource {
  sourceFile: string;

  sourceSha256: string;

  generatedAt: string;

  algorithm: string;

  routeCount: number;

  originalSegmentOccurrences: number;

  uniqueSegmentCount: number;

  mergedTrackCount: number;

  sharedTrackCount: number;

  multiColorTrackCount: number;

  coordinateCount: number;

  duplicateSegmentReductionPercent: number;

  tracksByColorCount: Record<string, number>;

  segmentsByColorCount: Record<string, number>;

  coordinateOrder: ["longitude", "latitude"];

  validationPassed: boolean;

  note: string;
}
