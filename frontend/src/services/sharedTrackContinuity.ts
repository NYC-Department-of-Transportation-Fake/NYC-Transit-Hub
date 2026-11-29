import type { Map as LeafletMap, Point } from "leaflet";

import type { SharedTrackColorGroup } from "../types/sharedTrackGeometry";

import type {
  TrackEndpoint,
  TrackJunction,
  SharedTrackTopology,
} from "./sharedTrackTopology";

import { getEndpointKey } from "./sharedTrackTopology";

// Minimum vector length
const EPSILON = 0.000001;

// Individual color band endpoint
export interface ColorBandEndpoint {
  id: string;
  trackId: string;
  endpoint: TrackEndpoint;
  color: string;
  colorIndex: number;
  routeIds: string[];
}

// Possible connection between two color bands
export interface ColorBandConnection {
  junctionId: string;
  color: string;
  source: ColorBandEndpoint;
  target: ColorBandEndpoint;
  sharedRouteIds: string[];
  routeOverlapScore: number;
  directionScore: number;
  score: number;
}

// Complete color continuity information
export interface SharedTrackContinuity {
  junctionConnections: Map<string, ColorBandConnection[]>;

  endpointConnections: Map<string, ColorBandConnection[]>;
}

// Generate a unique color band endpoint key
export function getColorBandEndpointKey(
  endpoint: TrackEndpoint,
  color: string,
): string {
  return `${getEndpointKey(endpoint.trackId, endpoint.endpoint)}:${color}`;
}

// Find route IDs shared by two groups
function getSharedRouteIds(first: string[], second: string[]): string[] {
  const secondRoutes = new Set(second);

  return first.filter((routeId) => secondRoutes.has(routeId)).sort();
}

// Calculate route membership similarity
function getRouteOverlapScore(first: string[], second: string[]): number {
  const sharedRoutes = getSharedRouteIds(first, second);

  const combinedRoutes = new Set([...first, ...second]);

  if (combinedRoutes.size === 0) {
    return 0;
  }

  return sharedRoutes.length / combinedRoutes.size;
}

// Create a color band endpoint
function createColorBandEndpoint(
  endpoint: TrackEndpoint,
  group: SharedTrackColorGroup,
  colorIndex: number,
): ColorBandEndpoint {
  return {
    id: getColorBandEndpointKey(endpoint, group.color),

    trackId: endpoint.trackId,

    endpoint,

    color: group.color,

    colorIndex,

    routeIds: [...group.routeIds],
  };
}

// Expand geographic endpoints into color band endpoints
function getJunctionColorBands(junction: TrackJunction): ColorBandEndpoint[] {
  const result: ColorBandEndpoint[] = [];

  for (const endpoint of junction.endpoints) {
    endpoint.colorGroups.forEach((group, index) => {
      result.push(createColorBandEndpoint(endpoint, group, index));
    });
  }

  return result;
}

// Calculate the outward direction from a junction
function getOutwardDirection(
  map: LeafletMap,
  endpoint: TrackEndpoint,
  zoom: number,
): Point | null {
  const [longitude, latitude] = endpoint.coordinate;

  const [adjacentLongitude, adjacentLatitude] = endpoint.adjacentCoordinate;

  const origin = map.project([latitude, longitude], zoom);

  const adjacent = map.project([adjacentLatitude, adjacentLongitude], zoom);

  const direction = adjacent.subtract(origin);

  const length = Math.hypot(direction.x, direction.y);

  if (length < EPSILON) {
    return null;
  }

  return direction.divideBy(length);
}

// Score geometric continuity between two endpoints
function getDirectionScore(
  map: LeafletMap,
  first: TrackEndpoint,
  second: TrackEndpoint,
  zoom: number,
): number {
  const firstDirection = getOutwardDirection(map, first, zoom);

  const secondDirection = getOutwardDirection(map, second, zoom);

  if (!firstDirection || !secondDirection) {
    return 0;
  }

  const dotProduct =
    firstDirection.x * secondDirection.x + firstDirection.y * secondDirection.y;

  const normalizedDot = Math.max(-1, Math.min(1, dotProduct));

  // Opposite outward directions represent
  // the strongest geometric continuation
  return (1 - normalizedDot) / 2;
}

// Create a valid connection candidate
function createConnection(
  map: LeafletMap,
  junction: TrackJunction,
  source: ColorBandEndpoint,
  target: ColorBandEndpoint,
  zoom: number,
): ColorBandConnection | null {
  // Do not connect a track to itself
  if (source.trackId === target.trackId) {
    return null;
  }

  // Only matching colors can be connected
  if (source.color !== target.color) {
    return null;
  }

  const sharedRouteIds = getSharedRouteIds(source.routeIds, target.routeIds);

  // Require at least one common route
  if (sharedRouteIds.length === 0) {
    return null;
  }

  const routeOverlapScore = getRouteOverlapScore(
    source.routeIds,
    target.routeIds,
  );

  const directionScore = getDirectionScore(
    map,
    source.endpoint,
    target.endpoint,
    zoom,
  );

  // Prioritize route membership over geometry
  const score = routeOverlapScore * 0.7 + directionScore * 0.3;

  return {
    junctionId: junction.id,

    color: source.color,

    source,

    target,

    sharedRouteIds,

    routeOverlapScore,

    directionScore,

    score,
  };
}

// Generate all valid connection candidates
export function buildJunctionConnections(
  map: LeafletMap,
  junction: TrackJunction,
  zoom: number = 12,
): ColorBandConnection[] {
  const bands = getJunctionColorBands(junction);

  const connections: ColorBandConnection[] = [];

  for (let firstIndex = 0; firstIndex < bands.length; firstIndex++) {
    for (
      let secondIndex = firstIndex + 1;
      secondIndex < bands.length;
      secondIndex++
    ) {
      const connection = createConnection(
        map,
        junction,
        bands[firstIndex],
        bands[secondIndex],
        zoom,
      );

      if (connection) {
        connections.push(connection);
      }
    }
  }

  // Maintain deterministic candidate ordering
  connections.sort((first, second) => {
    if (first.score !== second.score) {
      return second.score - first.score;
    }

    const firstKey = `${first.source.id}:${first.target.id}`;

    const secondKey = `${second.source.id}:${second.target.id}`;

    return firstKey.localeCompare(secondKey);
  });

  return connections;
}

// Register a connection for an endpoint
function registerConnection(
  index: Map<string, ColorBandConnection[]>,
  endpointId: string,
  connection: ColorBandConnection,
): void {
  const existing = index.get(endpointId);

  if (existing) {
    existing.push(connection);
  } else {
    index.set(endpointId, [connection]);
  }
}

// Build color continuity for the entire network
export function buildSharedTrackContinuity(
  map: LeafletMap,
  topology: SharedTrackTopology,
): SharedTrackContinuity {
  const junctionConnections = new Map<string, ColorBandConnection[]>();

  const endpointConnections = new Map<string, ColorBandConnection[]>();

  for (const junction of topology.junctions.values()) {
    const connections = buildJunctionConnections(map, junction);

    if (connections.length === 0) {
      continue;
    }

    junctionConnections.set(junction.id, connections);

    for (const connection of connections) {
      registerConnection(endpointConnections, connection.source.id, connection);

      registerConnection(endpointConnections, connection.target.id, connection);
    }
  }

  return {
    junctionConnections,
    endpointConnections,
  };
}

// Find all connections for a color band endpoint
export function getColorBandConnections(
  continuity: SharedTrackContinuity,
  endpoint: TrackEndpoint,
  color: string,
): ColorBandConnection[] {
  const endpointId = getColorBandEndpointKey(endpoint, color);

  return continuity.endpointConnections.get(endpointId) ?? [];
}

// Find the opposite endpoint of a connection
export function getOppositeColorBand(
  connection: ColorBandConnection,
  endpointId: string,
): ColorBandEndpoint | undefined {
  if (connection.source.id === endpointId) {
    return connection.target;
  }

  if (connection.target.id === endpointId) {
    return connection.source;
  }

  return undefined;
}

// Find the highest-scoring connection candidate
export function getBestColorBandConnection(
  continuity: SharedTrackContinuity,
  endpoint: TrackEndpoint,
  color: string,
): ColorBandConnection | undefined {
  const connections = getColorBandConnections(continuity, endpoint, color);

  return connections.reduce<ColorBandConnection | undefined>(
    (best, current) => {
      if (!best || current.score > best.score) {
        return current;
      }

      return best;
    },
    undefined,
  );
}
