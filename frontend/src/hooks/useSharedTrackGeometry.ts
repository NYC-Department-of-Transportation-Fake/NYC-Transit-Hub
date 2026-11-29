import { useQuery } from "@tanstack/react-query";

import type {
  SharedTrackPosition,
  SharedTrackFeature,
  SharedTrackFeatureCollection,
} from "../types/sharedTrackGeometry";

// Check whether a value is a valid object
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Validate a route ID
function isValidRouteId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// Validate a hexadecimal color
function isValidColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value);
}

// Validate a GeoJSON geographic coordinate
function isValidPosition(value: unknown): value is SharedTrackPosition {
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

// Validate a positive integer
function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

// Validate an individual shared track feature
function isValidFeature(value: unknown): value is SharedTrackFeature {
  if (!isRecord(value)) {
    return false;
  }

  if (
    value.type !== "Feature" ||
    typeof value.id !== "string" ||
    value.id.trim().length === 0
  ) {
    return false;
  }

  const properties = value.properties;
  const geometry = value.geometry;

  if (!isRecord(properties) || !isRecord(geometry)) {
    return false;
  }

  // Validate route memberships
  const routeIds = properties.routeIds;

  if (
    !Array.isArray(routeIds) ||
    routeIds.length === 0 ||
    !routeIds.every(isValidRouteId) ||
    new Set(routeIds).size !== routeIds.length
  ) {
    return false;
  }

  if (
    !isPositiveInteger(properties.routeCount) ||
    properties.routeCount !== routeIds.length
  ) {
    return false;
  }

  // Validate route colors
  const colors = properties.colors;

  if (
    !Array.isArray(colors) ||
    colors.length === 0 ||
    !colors.every(isValidColor) ||
    new Set(colors).size !== colors.length
  ) {
    return false;
  }

  if (
    !isPositiveInteger(properties.colorCount) ||
    properties.colorCount !== colors.length
  ) {
    return false;
  }

  // Validate color groups
  const colorGroups = properties.colorGroups;

  if (!Array.isArray(colorGroups) || colorGroups.length !== colors.length) {
    return false;
  }

  const assignedRouteIds = new Set<string>();
  const assignedColors = new Set<string>();

  for (const group of colorGroups) {
    if (!isRecord(group)) {
      return false;
    }

    if (
      !isValidColor(group.color) ||
      !colors.includes(group.color) ||
      assignedColors.has(group.color)
    ) {
      return false;
    }

    assignedColors.add(group.color);

    if (
      !Array.isArray(group.routeIds) ||
      group.routeIds.length === 0 ||
      !group.routeIds.every(isValidRouteId)
    ) {
      return false;
    }

    for (const routeId of group.routeIds) {
      if (!routeIds.includes(routeId) || assignedRouteIds.has(routeId)) {
        return false;
      }

      assignedRouteIds.add(routeId);
    }
  }

  // Ensure all routes belong to exactly one color group
  if (
    assignedRouteIds.size !== routeIds.length ||
    assignedColors.size !== colors.length
  ) {
    return false;
  }

  // Validate shared track flags
  if (
    properties.isShared !== routeIds.length > 1 ||
    properties.isMultiColor !== colors.length > 1
  ) {
    return false;
  }

  // Validate geographic geometry
  if (geometry.type !== "LineString") {
    return false;
  }

  const coordinates = geometry.coordinates;

  if (
    !Array.isArray(coordinates) ||
    coordinates.length < 2 ||
    !coordinates.every(isValidPosition)
  ) {
    return false;
  }

  // Validate segment count
  if (
    !isPositiveInteger(properties.segmentCount) ||
    properties.segmentCount !== coordinates.length - 1
  ) {
    return false;
  }

  // Reject consecutive duplicate coordinates
  for (let index = 1; index < coordinates.length; index++) {
    const previous = coordinates[index - 1];
    const current = coordinates[index];

    if (previous[0] === current[0] && previous[1] === current[1]) {
      return false;
    }
  }

  return true;
}

// Validate the complete shared track network
function validateSharedTrackGeometry(
  value: unknown,
): SharedTrackFeatureCollection {
  if (!isRecord(value)) {
    throw new Error("Invalid shared track geometry object.");
  }

  if (value.type !== "FeatureCollection") {
    throw new Error("Invalid shared track FeatureCollection.");
  }

  const features = value.features;

  if (!Array.isArray(features) || features.length === 0) {
    throw new Error("Shared track geometry contains no features.");
  }

  const featureIds = new Set<string>();

  const validatedFeatures: SharedTrackFeature[] = [];

  for (const feature of features) {
    if (!isValidFeature(feature)) {
      throw new Error("Invalid shared track geometry feature.");
    }

    if (featureIds.has(feature.id)) {
      throw new Error(`Duplicate shared track feature ID: ${feature.id}`);
    }

    featureIds.add(feature.id);

    validatedFeatures.push(feature);
  }

  return {
    type: "FeatureCollection",
    features: validatedFeatures,
  };
}

// Fetch the generated shared track geometry
async function fetchSharedTrackGeometry(
  signal?: AbortSignal,
): Promise<SharedTrackFeatureCollection> {
  const url =
    `${import.meta.env.BASE_URL}` + "data/subway-shared-tracks.geojson";

  const response = await fetch(url, {
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to load shared track geometry: ${response.status}`);
  }

  const data: unknown = await response.json();

  return validateSharedTrackGeometry(data);
}

// Shared track geometry query
export function useSharedTrackGeometry() {
  return useQuery({
    queryKey: ["subway-shared-track-geometry"],

    queryFn: ({ signal }) => fetchSharedTrackGeometry(signal),

    staleTime: Infinity,

    gcTime: Infinity,

    retry: 1,

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,
  });
}
