import { useQuery } from "@tanstack/react-query";

import type {
  GeoJSONPosition,
  SubwayRouteFeature,
  SubwayRouteFeatureCollection,
} from "../types/routeGeometry";

// Static GeoJSON data location
const GEOMETRY_URL = `${import.meta.env.BASE_URL}data/subway-routes.geojson`;

// Validate a generic object
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Validate a geographic coordinate
function isValidPosition(value: unknown): value is GeoJSONPosition {
  if (!Array.isArray(value) || value.length !== 2) {
    return false;
  }

  const [longitude, latitude] = value;

  return (
    typeof longitude === "number" &&
    typeof latitude === "number" &&
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    latitude >= -90 &&
    latitude <= 90
  );
}

// Validate a hexadecimal color
function isValidColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

// Validate one subway route feature
function isValidRouteFeature(value: unknown): value is SubwayRouteFeature {
  if (!isRecord(value)) {
    return false;
  }

  if (
    value.type !== "Feature" ||
    typeof value.id !== "string" ||
    !value.id.trim()
  ) {
    return false;
  }

  const properties = value.properties;
  const geometry = value.geometry;

  if (!isRecord(properties) || !isRecord(geometry)) {
    return false;
  }

  // Validate route properties
  if (
    properties.routeId !== value.id ||
    typeof properties.shortName !== "string" ||
    !properties.shortName.trim() ||
    typeof properties.longName !== "string" ||
    !isValidColor(properties.color) ||
    !isValidColor(properties.textColor) ||
    typeof properties.shapeCount !== "number" ||
    !Number.isInteger(properties.shapeCount) ||
    properties.shapeCount < 1
  ) {
    return false;
  }

  // Validate MultiLineString geometry
  if (
    geometry.type !== "MultiLineString" ||
    !Array.isArray(geometry.coordinates) ||
    geometry.coordinates.length === 0 ||
    geometry.coordinates.length !== properties.shapeCount
  ) {
    return false;
  }

  return geometry.coordinates.every(
    (line: unknown) =>
      Array.isArray(line) && line.length >= 2 && line.every(isValidPosition),
  );
}

// Validate the complete subway network
function validateGeometry(value: unknown): SubwayRouteFeatureCollection {
  if (
    !isRecord(value) ||
    value.type !== "FeatureCollection" ||
    !Array.isArray(value.features) ||
    value.features.length === 0
  ) {
    throw new Error("Invalid subway geometry dataset.");
  }

  const features: SubwayRouteFeature[] = [];
  const routeIds = new Set<string>();

  for (const feature of value.features) {
    if (!isValidRouteFeature(feature)) {
      throw new Error("Invalid subway route geometry.");
    }

    const routeId = feature.properties.routeId;

    if (routeIds.has(routeId)) {
      throw new Error(`Duplicate subway route: ${routeId}`);
    }

    routeIds.add(routeId);
    features.push(feature);
  }

  return {
    type: "FeatureCollection",
    features,
  };
}

// Fetch the static GeoJSON dataset
async function fetchSubwayGeometry(
  signal?: AbortSignal,
): Promise<SubwayRouteFeatureCollection> {
  const response = await fetch(GEOMETRY_URL, {
    signal,
  });

  if (!response.ok) {
    throw new Error(`Unable to load subway geometry (${response.status}).`);
  }

  const data: unknown = await response.json();

  return validateGeometry(data);
}

// Load and cache subway route geometry
export function useSubwayGeometry() {
  return useQuery({
    queryKey: ["subway-geometry"],

    queryFn: ({ signal }) => fetchSubwayGeometry(signal),

    // Static geometry does not require frequent refreshes.
    staleTime: Infinity,

    // Retain geometry for the lifetime of the QueryClient.
    gcTime: Infinity,

    retry: 1,

    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
