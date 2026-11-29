import { point } from "leaflet";

import type { Map as LeafletMap, LatLngTuple, Point } from "leaflet";

import type { SharedTrackFeatureCollection } from "../types/sharedTrackGeometry";

import type {
  ColorBandEndpoint,
  ColorBandConnection,
  SharedTrackContinuity,
} from "./sharedTrackContinuity";

import {
  getSharedTrackStyle,
  offsetTrackCoordinates,
} from "./sharedTrackPresentation";

// Minimum floating-point distance
const EPSILON = 0.000001;

// Preferred transition distance in screen pixels
const TRANSITION_DISTANCE = 12;

// Maximum endpoint adjustment in screen pixels
const MAX_ENDPOINT_SHIFT = 8;

// Minimum acceptable geometric continuity
const MIN_DIRECTION_SCORE = 0.25;

// Endpoint adjustment for an individual color band
export interface ColorBandTransition {
  start?: Point;
  end?: Point;
}

// Complete network transition index
export type SharedTrackTransitionIndex = Map<string, ColorBandTransition>;

// Projected color band endpoint
interface ProjectedBandEndpoint {
  position: Point;
  colorWidth: number;
}

// Generate a unique color band key
export function getBandKey(trackId: string, color: string): string {
  return `${trackId}:${color}`;
}

// Smooth interpolation between zero and one
export function smoothstep(value: number): number {
  const t = Math.max(0, Math.min(1, value));

  return t * t * (3 - 2 * t);
}

// Calculate the cumulative length of a projected path
function getCumulativeDistances(points: Point[]): number[] {
  const distances = [0];

  for (let index = 1; index < points.length; index++) {
    distances.push(
      distances[index - 1] + points[index - 1].distanceTo(points[index]),
    );
  }

  return distances;
}

// Insert additional points near transition boundaries
function insertTransitionPoints(points: Point[], distances: Point[]): Point[] {
  if (points.length < 2) {
    return points;
  }

  const result: Point[] = [points[0]];

  const cumulative = getCumulativeDistances(points);

  const totalLength = cumulative[cumulative.length - 1];

  const targetDistances = distances
    .map((value) => value.x)
    .filter(
      (distance) => distance > EPSILON && distance < totalLength - EPSILON,
    )
    .sort((first, second) => first - second);

  let targetIndex = 0;

  for (let index = 1; index < points.length; index++) {
    const segmentStart = cumulative[index - 1];
    const segmentEnd = cumulative[index];

    const segmentLength = segmentEnd - segmentStart;

    while (
      targetIndex < targetDistances.length &&
      targetDistances[targetIndex] < segmentEnd
    ) {
      const target = targetDistances[targetIndex];

      if (target > segmentStart + EPSILON && segmentLength > EPSILON) {
        const ratio = (target - segmentStart) / segmentLength;

        const start = points[index - 1];
        const end = points[index];

        result.push(
          point(
            start.x + (end.x - start.x) * ratio,

            start.y + (end.y - start.y) * ratio,
          ),
        );
      }

      targetIndex++;
    }

    result.push(points[index]);
  }

  return result;
}

// Obtain the highest-scoring candidate for an endpoint
function getBestConnection(
  continuity: SharedTrackContinuity,
  endpointId: string,
): ColorBandConnection | undefined {
  return continuity.endpointConnections
    .get(endpointId)
    ?.find((connection) => connection.directionScore >= MIN_DIRECTION_SCORE);
}

// Require both endpoints to prefer the same connection
function isMutualBestConnection(
  continuity: SharedTrackContinuity,
  connection: ColorBandConnection,
): boolean {
  const sourceBest = getBestConnection(continuity, connection.source.id);

  const targetBest = getBestConnection(continuity, connection.target.id);

  return sourceBest === connection && targetBest === connection;
}

// Build an index of projected color band endpoints
function buildProjectedEndpointIndex(
  map: LeafletMap,
  geometry: SharedTrackFeatureCollection,
  zoom: number,
): Map<string, ProjectedBandEndpoint> {
  const index = new Map<string, ProjectedBandEndpoint>();

  for (const feature of geometry.features) {
    const style = getSharedTrackStyle(feature.properties.colorCount, zoom);

    feature.properties.colorGroups.forEach((group, colorIndex) => {
      const coordinates = offsetTrackCoordinates(
        map,
        feature.geometry.coordinates,
        style.offsets[colorIndex],
        zoom,
      );

      if (coordinates.length < 2) {
        return;
      }

      const start = map.project(coordinates[0], zoom);

      const end = map.project(coordinates[coordinates.length - 1], zoom);

      index.set(`${feature.id}:start:${group.color}`, {
        position: start,
        colorWidth: style.colorWidth,
      });

      index.set(`${feature.id}:end:${group.color}`, {
        position: end,
        colorWidth: style.colorWidth,
      });
    });
  }

  return index;
}

// Register a transition target for one color band
function registerTransition(
  transitions: SharedTrackTransitionIndex,
  endpoint: ColorBandEndpoint,
  target: Point,
): void {
  const key = getBandKey(endpoint.trackId, endpoint.color);

  const existing = transitions.get(key) ?? {};

  if (endpoint.endpoint.endpoint === "start") {
    existing.start = target;
  } else {
    existing.end = target;
  }

  transitions.set(key, existing);
}

// Calculate a common target for two connected bands
function getAlignmentTarget(
  first: ProjectedBandEndpoint,
  second: ProjectedBandEndpoint,
): Point {
  return point(
    (first.position.x + second.position.x) / 2,
    (first.position.y + second.position.y) / 2,
  );
}

// Build transition targets for the shared subway network
export function buildSharedTrackTransitions(
  map: LeafletMap,
  geometry: SharedTrackFeatureCollection,
  continuity: SharedTrackContinuity,
  zoom: number,
): SharedTrackTransitionIndex {
  const transitions: SharedTrackTransitionIndex = new Map();

  const projectedEndpoints = buildProjectedEndpointIndex(map, geometry, zoom);

  for (const connections of continuity.junctionConnections.values()) {
    for (const connection of connections) {
      // Reject ambiguous or weak connections
      if (!isMutualBestConnection(continuity, connection)) {
        continue;
      }

      const source = projectedEndpoints.get(connection.source.id);

      const target = projectedEndpoints.get(connection.target.id);

      if (!source || !target) {
        continue;
      }

      const alignmentTarget = getAlignmentTarget(source, target);

      const sourceShift = source.position.distanceTo(alignmentTarget);

      const targetShift = target.position.distanceTo(alignmentTarget);

      // Avoid excessive geographic displacement
      if (
        sourceShift > MAX_ENDPOINT_SHIFT ||
        targetShift > MAX_ENDPOINT_SHIFT
      ) {
        continue;
      }

      registerTransition(transitions, connection.source, alignmentTarget);

      registerTransition(transitions, connection.target, alignmentTarget);
    }
  }

  return transitions;
}

// Apply smooth endpoint transitions in pixel space
export function applyProjectedTransitions(
  inputPoints: Point[],
  transition: ColorBandTransition,
): Point[] {
  if (inputPoints.length < 2 || (!transition.start && !transition.end)) {
    return inputPoints;
  }

  const originalDistances = getCumulativeDistances(inputPoints);

  const totalLength = originalDistances[originalDistances.length - 1];

  if (totalLength < EPSILON) {
    return inputPoints;
  }

  // Prevent start and end transition zones from overlapping
  const transitionDistance = Math.min(TRANSITION_DISTANCE, totalLength / 2);

  const sampleDistances: Point[] = [];

  // Add intermediate points for smoother interpolation
  for (let index = 1; index <= 4; index++) {
    const distance = (transitionDistance * index) / 4;

    if (transition.start) {
      sampleDistances.push(point(distance, 0));
    }

    if (transition.end) {
      sampleDistances.push(point(totalLength - distance, 0));
    }
  }

  const points = insertTransitionPoints(inputPoints, sampleDistances);

  const cumulative = getCumulativeDistances(points);

  const startPoint = points[0];

  const endPoint = points[points.length - 1];

  const startShift = transition.start
    ? transition.start.subtract(startPoint)
    : point(0, 0);

  const endShift = transition.end
    ? transition.end.subtract(endPoint)
    : point(0, 0);

  return points.map((current, index) => {
    const distanceFromStart = cumulative[index];

    const distanceFromEnd = totalLength - cumulative[index];

    const startWeight = transition.start
      ? 1 - smoothstep(distanceFromStart / transitionDistance)
      : 0;

    const endWeight = transition.end
      ? 1 - smoothstep(distanceFromEnd / transitionDistance)
      : 0;

    const displacement = point(
      startShift.x * startWeight + endShift.x * endWeight,

      startShift.y * startWeight + endShift.y * endWeight,
    );

    return current.add(displacement);
  });
}

// Apply endpoint transitions to Leaflet coordinates
export function applyTrackTransitions(
  map: LeafletMap,
  coordinates: LatLngTuple[],
  transition: ColorBandTransition | undefined,
  zoom: number,
): LatLngTuple[] {
  if (!transition || coordinates.length < 2) {
    return coordinates;
  }

  const projectedPoints = coordinates.map((coordinate) =>
    map.project(coordinate, zoom),
  );

  const adjustedPoints = applyProjectedTransitions(projectedPoints, transition);

  return adjustedPoints.map((projectedPoint): LatLngTuple => {
    const coordinate = map.unproject(projectedPoint, zoom);

    return [coordinate.lat, coordinate.lng];
  });
}
