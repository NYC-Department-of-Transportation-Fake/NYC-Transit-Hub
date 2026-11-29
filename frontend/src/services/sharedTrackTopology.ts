import type {
  SharedTrackPosition,
  SharedTrackFeature,
  SharedTrackColorGroup,
  SharedTrackFeatureCollection,
} from "../types/sharedTrackGeometry";

// Endpoint position within a track
export type TrackEndpointType = "start" | "end";

// Geographic endpoint information
export interface TrackEndpoint {
  trackId: string;
  endpoint: TrackEndpointType;
  coordinate: SharedTrackPosition;
  adjacentCoordinate: SharedTrackPosition;
  routeIds: string[];
  colors: string[];
  colorGroups: SharedTrackColorGroup[];
}

// Geographic junction between connected tracks
export interface TrackJunction {
  id: string;
  coordinate: SharedTrackPosition;
  endpoints: TrackEndpoint[];
  trackIds: string[];
  routeIds: string[];
  colors: string[];
  degree: number;
  isBranch: boolean;
  isMultiColor: boolean;
}

// Complete shared track topology
export interface SharedTrackTopology {
  endpointIndex: Map<string, TrackEndpoint[]>;
  junctions: Map<string, TrackJunction>;
  trackJunctions: Map<string, string[]>;
}

// Shared track topology statistics
export interface TopologyStatistics {
  trackCount: number;
  endpointCount: number;
  uniqueEndpointCount: number;
  terminalCount: number;
  junctionCount: number;
  branchCount: number;
  multiColorJunctionCount: number;
  maximumDegree: number;
}

// Generate an exact geographic coordinate key
export function getCoordinateKey(coordinate: SharedTrackPosition): string {
  const [longitude, latitude] = coordinate;

  return `${longitude},${latitude}`;
}

// Generate a unique track endpoint key
export function getEndpointKey(
  trackId: string,
  endpoint: TrackEndpointType,
): string {
  return `${trackId}:${endpoint}`;
}

// Create an endpoint from a shared track feature
function createTrackEndpoint(
  feature: SharedTrackFeature,
  endpoint: TrackEndpointType,
): TrackEndpoint {
  const coordinates = feature.geometry.coordinates;

  if (coordinates.length < 2) {
    throw new Error(`Invalid track geometry: ${feature.id}`);
  }

  const isStart = endpoint === "start";

  const coordinateIndex = isStart ? 0 : coordinates.length - 1;

  const adjacentIndex = isStart ? 1 : coordinates.length - 2;

  return {
    trackId: feature.id,

    endpoint,

    coordinate: coordinates[coordinateIndex],

    adjacentCoordinate: coordinates[adjacentIndex],

    routeIds: [...feature.properties.routeIds],

    colors: [...feature.properties.colors],

    colorGroups: feature.properties.colorGroups.map((group) => ({
      color: group.color,
      routeIds: [...group.routeIds],
    })),
  };
}

// Add an endpoint to the geographic index
function registerEndpoint(
  endpointIndex: Map<string, TrackEndpoint[]>,
  endpoint: TrackEndpoint,
): void {
  const key = getCoordinateKey(endpoint.coordinate);

  const existingEndpoints = endpointIndex.get(key);

  if (existingEndpoints) {
    existingEndpoints.push(endpoint);
  } else {
    endpointIndex.set(key, [endpoint]);
  }
}

// Build an index containing all track endpoints
export function buildEndpointIndex(
  geometry: SharedTrackFeatureCollection,
): Map<string, TrackEndpoint[]> {
  const endpointIndex = new Map<string, TrackEndpoint[]>();

  for (const feature of geometry.features) {
    const start = createTrackEndpoint(feature, "start");

    const end = createTrackEndpoint(feature, "end");

    registerEndpoint(endpointIndex, start);

    registerEndpoint(endpointIndex, end);
  }

  return endpointIndex;
}

// Collect unique values in a stable order
function collectUniqueValues(values: string[]): string[] {
  return [...new Set(values)].sort();
}

// Create a junction from connected endpoints
function createJunction(
  coordinateKey: string,
  endpoints: TrackEndpoint[],
): TrackJunction {
  const trackIds = collectUniqueValues(
    endpoints.map((endpoint) => endpoint.trackId),
  );

  const routeIds = collectUniqueValues(
    endpoints.flatMap((endpoint) => endpoint.routeIds),
  );

  const colors = collectUniqueValues(
    endpoints.flatMap((endpoint) => endpoint.colors),
  );

  return {
    id: `junction:${coordinateKey}`,

    coordinate: endpoints[0].coordinate,

    endpoints: [...endpoints],

    trackIds,

    routeIds,

    colors,

    degree: endpoints.length,

    isBranch: endpoints.length >= 3,

    isMultiColor: colors.length > 1,
  };
}

// Identify geographic junctions
export function buildJunctionIndex(
  endpointIndex: Map<string, TrackEndpoint[]>,
): Map<string, TrackJunction> {
  const junctions = new Map<string, TrackJunction>();

  for (const [key, endpoints] of endpointIndex) {
    const uniqueTrackIds = new Set(
      endpoints.map((endpoint) => endpoint.trackId),
    );

    // Ignore isolated terminals and standalone loops
    if (uniqueTrackIds.size < 2) {
      continue;
    }

    const junction = createJunction(key, endpoints);

    junctions.set(junction.id, junction);
  }

  return junctions;
}

// Build a reverse index from tracks to junctions
function buildTrackJunctionIndex(
  junctions: Map<string, TrackJunction>,
): Map<string, string[]> {
  const trackJunctions = new Map<string, string[]>();

  for (const junction of junctions.values()) {
    for (const trackId of junction.trackIds) {
      const existingJunctions = trackJunctions.get(trackId);

      if (existingJunctions) {
        existingJunctions.push(junction.id);
      } else {
        trackJunctions.set(trackId, [junction.id]);
      }
    }
  }

  return trackJunctions;
}

// Build the complete shared track topology
export function buildSharedTrackTopology(
  geometry: SharedTrackFeatureCollection,
): SharedTrackTopology {
  const endpointIndex = buildEndpointIndex(geometry);

  const junctions = buildJunctionIndex(endpointIndex);

  const trackJunctions = buildTrackJunctionIndex(junctions);

  return {
    endpointIndex,
    junctions,
    trackJunctions,
  };
}

// Find a junction at a geographic coordinate
export function getJunctionAtCoordinate(
  topology: SharedTrackTopology,
  coordinate: SharedTrackPosition,
): TrackJunction | undefined {
  const coordinateKey = getCoordinateKey(coordinate);

  return topology.junctions.get(`junction:${coordinateKey}`);
}

// Find all junctions connected to a track
export function getTrackJunctions(
  topology: SharedTrackTopology,
  trackId: string,
): TrackJunction[] {
  const junctionIds = topology.trackJunctions.get(trackId) ?? [];

  const result: TrackJunction[] = [];

  for (const junctionId of junctionIds) {
    const junction = topology.junctions.get(junctionId);

    if (junction) {
      result.push(junction);
    }
  }

  return result;
}

// Find connected endpoints from other tracks
export function getConnectedEndpoints(
  topology: SharedTrackTopology,
  endpoint: TrackEndpoint,
): TrackEndpoint[] {
  const key = getCoordinateKey(endpoint.coordinate);

  const endpoints = topology.endpointIndex.get(key) ?? [];

  return endpoints.filter(
    (candidate) => candidate.trackId !== endpoint.trackId,
  );
}

// Calculate shared track topology statistics
export function getTopologyStatistics(
  geometry: SharedTrackFeatureCollection,
  topology: SharedTrackTopology,
): TopologyStatistics {
  let endpointCount = 0;
  let terminalCount = 0;
  let branchCount = 0;
  let multiColorJunctionCount = 0;
  let maximumDegree = 0;

  for (const endpoints of topology.endpointIndex.values()) {
    endpointCount += endpoints.length;

    if (endpoints.length === 1) {
      terminalCount++;
    }
  }

  for (const junction of topology.junctions.values()) {
    if (junction.isBranch) {
      branchCount++;
    }

    if (junction.isMultiColor) {
      multiColorJunctionCount++;
    }

    maximumDegree = Math.max(maximumDegree, junction.degree);
  }

  return {
    trackCount: geometry.features.length,

    endpointCount,

    uniqueEndpointCount: topology.endpointIndex.size,

    terminalCount,

    junctionCount: topology.junctions.size,

    branchCount,

    multiColorJunctionCount,

    maximumDegree,
  };
}
