import { point } from "leaflet";

import type { LatLngTuple, Map as LeafletMap, Point } from "leaflet";

import type { SharedTrackPosition } from "../types/sharedTrackGeometry";

// Track rendering configuration
export interface SharedTrackStyle {
  colorWidth: number;
  totalWidth: number;
  offsets: number[];
}

// Floating-point comparison tolerance
const EPSILON = 0.000001;

// Maximum offset at sharp corners
const MITER_LIMIT = 2;

// Return a width multiplier for the current zoom level
export function getZoomScale(zoom: number): number {
  if (zoom <= 10) {
    return 0.65;
  }

  if (zoom <= 11) {
    return 0.8;
  }

  if (zoom <= 13) {
    return 1;
  }

  if (zoom <= 15) {
    return 1.15;
  }

  return 1.3;
}

// Return the base width for each color
export function getBaseColorWidth(colorCount: number): number {
  if (colorCount <= 1) {
    return 3.5;
  }

  if (colorCount === 2) {
    return 2.5;
  }

  if (colorCount === 3) {
    return 2.2;
  }

  return Math.min(2, 8 / colorCount);
}

// Calculate adjacent color widths and offsets
export function getSharedTrackStyle(
  colorCount: number,
  zoom: number,
): SharedTrackStyle {
  if (!Number.isInteger(colorCount) || colorCount < 1) {
    throw new Error("Invalid shared track color count.");
  }

  const colorWidth = getBaseColorWidth(colorCount) * getZoomScale(zoom);

  const totalWidth = colorWidth * colorCount;

  const offsets = Array.from(
    { length: colorCount },
    (_, index) => (index - (colorCount - 1) / 2) * colorWidth,
  );

  return {
    colorWidth,
    totalWidth,
    offsets,
  };
}

// Convert GeoJSON positions to Leaflet coordinates
export function toLatLngCoordinates(
  coordinates: SharedTrackPosition[],
): LatLngTuple[] {
  return coordinates.map(
    ([longitude, latitude]): LatLngTuple => [latitude, longitude],
  );
}

// Calculate the length of a vector
function vectorLength(x: number, y: number): number {
  return Math.hypot(x, y);
}

// Calculate a normalized perpendicular vector
function getSegmentNormal(start: Point, end: Point): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  const length = vectorLength(dx, dy);

  if (length < EPSILON) {
    return point(0, 0);
  }

  return point(-dy / length, dx / length);
}

// Calculate the dot product of two vectors
function dotProduct(first: Point, second: Point): number {
  return first.x * second.x + first.y * second.y;
}

// Calculate the offset at an interior vertex
function getVertexOffset(
  previousNormal: Point,
  nextNormal: Point,
  offset: number,
): Point {
  const combinedX = previousNormal.x + nextNormal.x;

  const combinedY = previousNormal.y + nextNormal.y;

  const length = vectorLength(combinedX, combinedY);

  if (length < EPSILON) {
    return nextNormal.multiplyBy(offset);
  }

  const miter = point(combinedX / length, combinedY / length);

  const denominator = dotProduct(miter, nextNormal);

  if (Math.abs(denominator) < EPSILON) {
    return nextNormal.multiplyBy(offset);
  }

  const miterLength = offset / denominator;

  const maximumLength = Math.abs(offset) * MITER_LIMIT;

  const limitedLength = Math.max(
    -maximumLength,
    Math.min(maximumLength, miterLength),
  );

  return miter.multiplyBy(limitedLength);
}

// Remove consecutive duplicate projected points
function removeDuplicatePoints(points: Point[]): Point[] {
  const result: Point[] = [];

  for (const current of points) {
    const previous = result[result.length - 1];

    if (!previous || previous.distanceTo(current) > EPSILON) {
      result.push(current);
    }
  }

  return result;
}

// Calculate a parallel path in projected pixel coordinates
export function offsetProjectedPath(
  inputPoints: Point[],
  offset: number,
): Point[] {
  const points = removeDuplicatePoints(inputPoints);

  if (points.length < 2) {
    return points;
  }

  if (Math.abs(offset) < EPSILON) {
    return points;
  }

  const isClosed =
    points.length > 2 &&
    points[0].distanceTo(points[points.length - 1]) < EPSILON;

  const normals: Point[] = [];

  for (let index = 0; index < points.length - 1; index++) {
    normals.push(getSegmentNormal(points[index], points[index + 1]));
  }

  const result: Point[] = [];

  for (let index = 0; index < points.length; index++) {
    const current = points[index];

    let displacement: Point;

    // Preserve continuity at closed path endpoints
    if (isClosed && (index === 0 || index === points.length - 1)) {
      displacement = getVertexOffset(
        normals[normals.length - 1],
        normals[0],
        offset,
      );
    }

    // Offset the first endpoint
    else if (index === 0) {
      displacement = normals[0].multiplyBy(offset);
    }

    // Offset the final endpoint
    else if (index === points.length - 1) {
      displacement = normals[normals.length - 1].multiplyBy(offset);
    }

    // Offset an interior vertex
    else {
      displacement = getVertexOffset(
        normals[index - 1],
        normals[index],
        offset,
      );
    }

    result.push(current.add(displacement));
  }

  return result;
}

// Calculate a geographically projected offset path
export function offsetTrackCoordinates(
  map: LeafletMap,
  coordinates: SharedTrackPosition[],
  offset: number,
  zoom: number = map.getZoom(),
): LatLngTuple[] {
  const originalCoordinates = toLatLngCoordinates(coordinates);

  if (originalCoordinates.length < 2 || Math.abs(offset) < EPSILON) {
    return originalCoordinates;
  }

  // Project geographic coordinates into pixel space
  const projectedPoints = originalCoordinates.map((coordinate) =>
    map.project(coordinate, zoom),
  );

  // Calculate the parallel pixel path
  const offsetPoints = offsetProjectedPath(projectedPoints, offset);

  if (offsetPoints.length < 2) {
    return originalCoordinates;
  }

  // Convert the offset path back to geographic coordinates
  return offsetPoints.map((projectedPoint): LatLngTuple => {
    const coordinate = map.unproject(projectedPoint, zoom);

    return [coordinate.lat, coordinate.lng];
  });
}
