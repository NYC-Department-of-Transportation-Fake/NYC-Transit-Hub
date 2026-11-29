// GeoJSON coordinate order: [longitude, latitude]
export type GeoJSONPosition = [longitude: number, latitude: number];

// A continuous geographic path
export type RouteLineString = GeoJSONPosition[];

// Multiple paths belonging to the same subway route
export type RouteMultiLineString = RouteLineString[];

// Subway route display properties
export interface SubwayRouteProperties {
  routeId: string;
  shortName: string;
  longName: string;
  color: string;
  textColor: string;
  shapeCount: number;
}

// GeoJSON geometry for a subway route
export interface SubwayRouteGeometry {
  type: "MultiLineString";
  coordinates: RouteMultiLineString;
}

// A single subway route feature
export interface SubwayRouteFeature {
  type: "Feature";
  id: string;
  properties: SubwayRouteProperties;
  geometry: SubwayRouteGeometry;
}

// Complete subway network
export interface SubwayRouteFeatureCollection {
  type: "FeatureCollection";
  features: SubwayRouteFeature[];
}

// Official GTFS feed information
export interface SubwayFeedInfo {
  feed_publisher_name: string;
  feed_publisher_url: string;
  feed_lang: string;
  feed_start_date: string;
  feed_end_date: string;
  feed_version: string;
  feed_contact_url: string;
}

// Metadata describing the generated geometry dataset
export interface SubwayGeometrySource {
  sourceUrl: string;
  sourceSha256: string;
  generatedAt: string;
  feedInfo: SubwayFeedInfo[];
  routeCount: number;
  pathCount: number;
  coordinateCount: number;
  coordinateOrder: ["longitude", "latitude"];
  note: string;
}
