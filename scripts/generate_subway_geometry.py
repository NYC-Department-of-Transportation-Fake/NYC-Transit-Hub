
import csv
import hashlib
import json
import os
import re

from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path


# Project and data paths
PROJECT_ROOT = Path(__file__).resolve().parents[1]

GTFS_DIR = (
    Path(os.environ["TEMP"])
    / "nyc-subway-gtfs"
    / "extracted"
)

GTFS_ZIP = GTFS_DIR.parent / "gtfs_subway.zip"

OUTPUT_DIR = PROJECT_ROOT / "frontend" / "public" / "data"

GEOJSON_FILE = OUTPUT_DIR / "subway-routes.geojson"
SOURCE_FILE = OUTPUT_DIR / "subway-routes-source.json"

SOURCE_URL = (
    "https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip"
)


# Read a GTFS CSV file
def read_csv(filename):
    path = GTFS_DIR / filename

    if not path.is_file():
        raise FileNotFoundError(f"Missing GTFS file: {path}")

    with path.open(
        "r",
        encoding="utf-8-sig",
        newline="",
    ) as file:
        return list(csv.DictReader(file))


# Normalize a GTFS color
def normalize_color(value, fallback):
    value = (value or "").strip().lstrip("#")

    if re.fullmatch(r"[0-9a-fA-F]{6}", value):
        return f"#{value.upper()}"

    return fallback


# Load official subway route information
def load_routes():
    routes = {}

    for row in read_csv("routes.txt"):
        if row["route_type"] != "1":
            continue

        route_id = row["route_id"].strip()

        routes[route_id] = {
            "routeId": route_id,
            "shortName": row["route_short_name"],
            "longName": row["route_long_name"],
            "color": normalize_color(
                row["route_color"],
                "#808183",
            ),
            "textColor": normalize_color(
                row["route_text_color"],
                "#FFFFFF",
            ),
        }

    return routes


# Associate subway routes with unique shape IDs
def load_route_shapes(routes):
    route_shapes = defaultdict(set)

    for row in read_csv("trips.txt"):
        route_id = row["route_id"].strip()
        shape_id = row["shape_id"].strip()

        if route_id in routes and shape_id:
            route_shapes[route_id].add(shape_id)

    return route_shapes


# Load ordered geographic coordinates
def load_shapes():
    shape_points = defaultdict(list)

    for row in read_csv("shapes.txt"):
        shape_id = row["shape_id"].strip()

        sequence = int(row["shape_pt_sequence"])

        latitude = float(row["shape_pt_lat"])
        longitude = float(row["shape_pt_lon"])

        if not (
            -90 <= latitude <= 90
            and -180 <= longitude <= 180
        ):
            raise ValueError(
                f"Invalid coordinates in shape {shape_id}"
            )

        # GeoJSON uses longitude, latitude order.
        point = (
            round(longitude, 6),
            round(latitude, 6),
        )

        shape_points[shape_id].append(
            (sequence, point)
        )

    shapes = {}

    for shape_id, points in shape_points.items():
        points.sort(key=lambda item: item[0])

        coordinates = []

        for _, point in points:
            if not coordinates or coordinates[-1] != point:
                coordinates.append(point)

        if len(coordinates) >= 2:
            shapes[shape_id] = coordinates

    return shapes


# Identify identical paths in either direction
def geometry_key(coordinates):
    forward = tuple(coordinates)
    backward = tuple(reversed(coordinates))

    return min(forward, backward)


# Generate one MultiLineString feature per route
def build_geojson(routes, route_shapes, shapes):
    features = []
    missing_shapes = set()

    for route_id in sorted(routes):
        route = routes[route_id]

        unique_paths = set()
        geometries = []

        for shape_id in sorted(route_shapes[route_id]):
            coordinates = shapes.get(shape_id)

            if not coordinates:
                missing_shapes.add(shape_id)
                continue

            key = geometry_key(coordinates)

            if key in unique_paths:
                continue

            unique_paths.add(key)

            geometries.append(coordinates)

        if not geometries:
            print(
                f"WARNING: No geometry for route {route_id}"
            )
            continue

        feature = {
            "type": "Feature",
            "id": route_id,
            "properties": {
                **route,
                "shapeCount": len(geometries),
            },
            "geometry": {
                "type": "MultiLineString",
                "coordinates": geometries,
            },
        }

        features.append(feature)

        point_count = sum(
            len(line) for line in geometries
        )

        print(
            f"Route {route_id}: "
            f"{len(geometries)} paths, "
            f"{point_count:,} points, "
            f"{route['color']}"
        )

    if missing_shapes:
        raise ValueError(
            f"Missing {len(missing_shapes)} referenced shapes: "
            f"{sorted(missing_shapes)[:10]}"
        )

    if not features:
        raise ValueError("No route geometry generated")

    return {
        "type": "FeatureCollection",
        "features": features,
    }


# Record official data source and feed version
def build_source_metadata(geojson):
    feed_info = read_csv("feed_info.txt")

    features = geojson["features"]

    total_paths = sum(
        len(feature["geometry"]["coordinates"])
        for feature in features
    )

    total_points = sum(
        len(line)
        for feature in features
        for line in feature["geometry"]["coordinates"]
    )

    source_hash = hashlib.sha256(
        GTFS_ZIP.read_bytes()
    ).hexdigest()

    return {
        "sourceUrl": SOURCE_URL,
        "sourceSha256": source_hash,
        "generatedAt": datetime.now(
            timezone.utc
        ).isoformat(),
        "feedInfo": feed_info,
        "routeCount": len(features),
        "pathCount": total_paths,
        "coordinateCount": total_points,
        "coordinateOrder": [
            "longitude",
            "latitude",
        ],
        "note": (
            "Scheduled subway route geometry. "
            "Not real-time train positions or service status."
        ),
    }


# Write a JSON file
def write_json(path, data, compact=False):
    with path.open("w", encoding="utf-8") as file:
        json.dump(
            data,
            file,
            ensure_ascii=False,
            allow_nan=False,
            indent=None if compact else 2,
            separators=(",", ":") if compact else None,
        )

        file.write("\n")


# Main processing pipeline
def main():
    print("=" * 60)
    print("NYC Subway Geometry Generator")
    print("=" * 60)

    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    print("\nLoading official routes...")
    routes = load_routes()
    print(f"Loaded {len(routes)} subway routes.")

    print("\nLoading route-to-shape mappings...")
    route_shapes = load_route_shapes(routes)

    print("\nLoading geographic coordinates...")
    shapes = load_shapes()
    print(f"Loaded {len(shapes)} unique shape IDs.")

    print("\nGenerating route geometry...")
    geojson = build_geojson(
        routes,
        route_shapes,
        shapes,
    )

    metadata = build_source_metadata(geojson)

    write_json(
        GEOJSON_FILE,
        geojson,
        compact=True,
    )

    write_json(
        SOURCE_FILE,
        metadata,
    )

    print("\n" + "=" * 60)
    print("Generation completed successfully")
    print("=" * 60)

    print(f"Routes: {metadata['routeCount']}")
    print(f"Paths: {metadata['pathCount']:,}")
    print(f"Coordinates: {metadata['coordinateCount']:,}")

    print(
        f"GeoJSON size: "
        f"{GEOJSON_FILE.stat().st_size / 1024:,.2f} KB"
    )

    print(f"\nGeoJSON: {GEOJSON_FILE}")
    print(f"Metadata: {SOURCE_FILE}")


if __name__ == "__main__":
    main()
