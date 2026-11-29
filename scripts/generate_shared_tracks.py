
import hashlib
import json

from collections import defaultdict, Counter
from datetime import datetime, timezone
from pathlib import Path


# Project and geometry paths
PROJECT_ROOT = Path(__file__).resolve().parents[1]

DATA_DIR = (
    PROJECT_ROOT
    / "frontend"
    / "public"
    / "data"
)

INPUT_FILE = DATA_DIR / "subway-routes.geojson"

OUTPUT_FILE = DATA_DIR / "subway-shared-tracks.geojson"

SOURCE_FILE = DATA_DIR / "subway-shared-tracks-source.json"


# Load existing subway route geometry
def load_geojson():
    if not INPUT_FILE.is_file():
        raise FileNotFoundError(
            f"Missing geometry file: {INPUT_FILE}"
        )

    with INPUT_FILE.open(
        "r",
        encoding="utf-8",
    ) as file:
        data = json.load(file)

    if data.get("type") != "FeatureCollection":
        raise ValueError(
            "Invalid input GeoJSON FeatureCollection"
        )

    if not data.get("features"):
        raise ValueError(
            "Input GeoJSON contains no route features"
        )

    return data


# Normalize a segment in either direction
def segment_key(start, end):
    start = tuple(start)
    end = tuple(end)

    return min(
        (start, end),
        (end, start),
    )


# Collect unique geographic segments and route information
def collect_segments(geojson):
    segments = defaultdict(set)

    route_metadata = {}

    total_occurrences = 0

    for feature in geojson["features"]:
        properties = feature["properties"]

        route_id = properties["routeId"]

        route_metadata[route_id] = {
            "routeId": route_id,
            "shortName": properties["shortName"],
            "longName": properties["longName"],
            "color": properties["color"],
            "textColor": properties["textColor"],
        }

        geometry = feature["geometry"]

        if geometry["type"] != "MultiLineString":
            raise ValueError(
                f"Unexpected geometry type for {route_id}"
            )

        for line in geometry["coordinates"]:
            for start, end in zip(line, line[1:]):
                if start == end:
                    continue

                key = segment_key(start, end)

                segments[key].add(route_id)

                total_occurrences += 1

    return (
        segments,
        route_metadata,
        total_occurrences,
    )


# Group routes that share the same display color
def build_color_groups(route_ids, route_metadata):
    groups = defaultdict(list)

    for route_id in sorted(route_ids):
        color = route_metadata[route_id]["color"]

        groups[color].append(route_id)

    return [
        {
            "color": color,
            "routeIds": sorted(groups[color]),
        }
        for color in sorted(groups)
    ]


# Build the complete geographic adjacency graph
def build_global_adjacency(segments):
    adjacency = defaultdict(set)

    for start, end in segments:
        adjacency[start].add(end)
        adjacency[end].add(start)

    return adjacency


# Group segments with identical route memberships
def group_segments(segments):
    groups = defaultdict(set)

    for segment, route_ids in segments.items():
        signature = tuple(sorted(route_ids))

        groups[signature].add(segment)

    return groups


# Build an adjacency graph for one route group
def build_group_adjacency(group_segments):
    adjacency = defaultdict(set)

    for start, end in group_segments:
        adjacency[start].add(end)
        adjacency[end].add(start)

    return adjacency


# Check whether a path should stop at a geographic node
def is_boundary(
    point,
    group_adjacency,
    global_adjacency,
):
    group_degree = len(group_adjacency[point])

    global_degree = len(global_adjacency[point])

    return (
        group_degree != 2
        or global_degree != 2
    )


# Walk through connected and unvisited segments
def walk_path(
    start,
    next_point,
    group_adjacency,
    global_adjacency,
    visited,
):
    coordinates = [
        start,
        next_point,
    ]

    visited.add(
        segment_key(start, next_point)
    )

    previous = start
    current = next_point

    while True:
        if current == start:
            break

        if is_boundary(
            current,
            group_adjacency,
            global_adjacency,
        ):
            break

        candidates = []

        for neighbor in sorted(
            group_adjacency[current]
        ):
            if neighbor == previous:
                continue

            key = segment_key(
                current,
                neighbor,
            )

            if key not in visited:
                candidates.append(neighbor)

        if len(candidates) != 1:
            break

        next_point = candidates[0]

        visited.add(
            segment_key(current, next_point)
        )

        coordinates.append(next_point)

        previous = current
        current = next_point

    return coordinates


# Merge connected segments into continuous paths
def merge_group_segments(
    group_segments,
    global_adjacency,
):
    adjacency = build_group_adjacency(
        group_segments
    )

    visited = set()

    paths = []

    # Process paths starting at endpoints and junctions
    boundary_points = sorted(
        point
        for point in adjacency
        if is_boundary(
            point,
            adjacency,
            global_adjacency,
        )
    )

    for start in boundary_points:
        for neighbor in sorted(adjacency[start]):
            key = segment_key(
                start,
                neighbor,
            )

            if key in visited:
                continue

            path = walk_path(
                start,
                neighbor,
                adjacency,
                global_adjacency,
                visited,
            )

            paths.append(path)

    # Process remaining closed loops
    for start, end in sorted(group_segments):
        key = segment_key(start, end)

        if key in visited:
            continue

        path = walk_path(
            start,
            end,
            adjacency,
            global_adjacency,
            visited,
        )

        paths.append(path)

    # Ensure every input segment has been processed
    if visited != group_segments:
        raise ValueError(
            "Segment merging did not preserve all segments"
        )

    return paths


# Normalize the direction of a merged path
def normalize_path(coordinates):
    forward = tuple(coordinates)

    backward = tuple(
        reversed(coordinates)
    )

    return min(
        forward,
        backward,
    )


# Build one GeoJSON feature for a merged track
def build_track_feature(
    feature_id,
    route_ids,
    coordinates,
    route_metadata,
):
    color_groups = build_color_groups(
        route_ids,
        route_metadata,
    )

    colors = [
        group["color"]
        for group in color_groups
    ]

    coordinates = normalize_path(
        coordinates
    )

    return {
        "type": "Feature",

        "id": feature_id,

        "properties": {
            "routeIds": list(route_ids),

            "routeCount": len(route_ids),

            "colors": colors,

            "colorGroups": color_groups,

            "colorCount": len(colors),

            "segmentCount": len(coordinates) - 1,

            "isShared": len(route_ids) > 1,

            "isMultiColor": len(colors) > 1,
        },

        "geometry": {
            "type": "LineString",

            "coordinates": [
                list(point)
                for point in coordinates
            ],
        },
    }


# Generate merged shared-track GeoJSON
def build_shared_tracks(
    segments,
    route_metadata,
):
    grouped_segments = group_segments(
        segments
    )

    global_adjacency = build_global_adjacency(
        segments
    )

    features = []

    track_index = 1

    print(
        f"Route membership groups: "
        f"{len(grouped_segments):,}"
    )

    for route_ids in sorted(grouped_segments):
        group = grouped_segments[route_ids]

        paths = merge_group_segments(
            group,
            global_adjacency,
        )

        paths = sorted(
            normalize_path(path)
            for path in paths
        )

        for coordinates in paths:
            if len(coordinates) < 2:
                raise ValueError(
                    "Merged path has insufficient coordinates"
                )

            feature_id = (
                f"track-{track_index:06d}"
            )

            feature = build_track_feature(
                feature_id,
                route_ids,
                coordinates,
                route_metadata,
            )

            features.append(feature)

            track_index += 1

    return {
        "type": "FeatureCollection",

        "features": features,
    }


# Validate merged geometry against original segments
def validate_shared_tracks(
    geojson,
    original_segments,
    route_metadata,
):
    reconstructed_segments = {}

    feature_ids = set()

    total_segment_count = 0

    for feature in geojson["features"]:
        feature_id = feature["id"]

        if feature_id in feature_ids:
            raise ValueError(
                f"Duplicate feature ID: {feature_id}"
            )

        feature_ids.add(feature_id)

        properties = feature["properties"]

        route_ids = set(
            properties["routeIds"]
        )

        coordinates = feature[
            "geometry"
        ]["coordinates"]

        expected_count = (
            len(coordinates) - 1
        )

        if (
            properties["segmentCount"]
            != expected_count
        ):
            raise ValueError(
                f"Invalid segment count: {feature_id}"
            )

        expected_colors = {
            route_metadata[route_id]["color"]
            for route_id in route_ids
        }

        if set(properties["colors"]) != expected_colors:
            raise ValueError(
                f"Invalid route colors: {feature_id}"
            )

        expected_groups = build_color_groups(
            route_ids,
            route_metadata,
        )

        if (
            properties["colorGroups"]
            != expected_groups
        ):
            raise ValueError(
                f"Invalid color groups: {feature_id}"
            )

        for start, end in zip(
            coordinates,
            coordinates[1:],
        ):
            if start == end:
                raise ValueError(
                    f"Zero-length segment: {feature_id}"
                )

            key = segment_key(
                start,
                end,
            )

            if key in reconstructed_segments:
                raise ValueError(
                    f"Duplicate geographic segment: {key}"
                )

            reconstructed_segments[key] = (
                route_ids.copy()
            )

            total_segment_count += 1

    original_count = len(
        original_segments
    )

    if total_segment_count != original_count:
        raise ValueError(
            "Original and reconstructed segment counts differ"
        )

    if reconstructed_segments != original_segments:
        raise ValueError(
            "Original route memberships were not preserved"
        )

    return total_segment_count


# Build source metadata and processing statistics
def build_metadata(
    geojson,
    segments,
    route_metadata,
    total_occurrences,
):
    features = geojson["features"]

    color_distribution = Counter()

    segment_color_distribution = Counter()

    shared_track_count = 0

    multi_color_track_count = 0

    coordinate_count = 0

    for feature in features:
        properties = feature["properties"]

        color_count = properties["colorCount"]

        color_distribution[color_count] += 1

        segment_color_distribution[color_count] += (
            properties["segmentCount"]
        )

        if properties["isShared"]:
            shared_track_count += 1

        if properties["isMultiColor"]:
            multi_color_track_count += 1

        coordinate_count += len(
            feature["geometry"]["coordinates"]
        )

    unique_segment_count = len(segments)

    reduction = (
        1 - unique_segment_count / total_occurrences
        if total_occurrences
        else 0
    )

    return {
        "sourceFile": INPUT_FILE.name,

        "sourceSha256": hashlib.sha256(
            INPUT_FILE.read_bytes()
        ).hexdigest(),

        "generatedAt": datetime.now(
            timezone.utc
        ).isoformat(),

        "algorithm": (
            "Exact segment matching and "
            "topology-aware path merging"
        ),

        "routeCount": len(route_metadata),

        "originalSegmentOccurrences": (
            total_occurrences
        ),

        "uniqueSegmentCount": (
            unique_segment_count
        ),

        "mergedTrackCount": len(features),

        "sharedTrackCount": shared_track_count,

        "multiColorTrackCount": (
            multi_color_track_count
        ),

        "coordinateCount": coordinate_count,

        "duplicateSegmentReductionPercent": round(
            reduction * 100,
            2,
        ),

        "tracksByColorCount": dict(
            sorted(
                color_distribution.items()
            )
        ),

        "segmentsByColorCount": dict(
            sorted(
                segment_color_distribution.items()
            )
        ),

        "coordinateOrder": [
            "longitude",
            "latitude",
        ],

        "validationPassed": True,

        "note": (
            "Shared geographic paths derived from "
            "scheduled MTA GTFS route geometry. "
            "Exact geometric overlap does not "
            "necessarily represent a single physical track. "
            "Near-matching segments are not merged. "
            "Original geographic coordinates and "
            "route memberships are preserved."
        ),
    }


# Write a JSON file
def write_json(
    path,
    data,
    compact=False,
):
    with path.open(
        "w",
        encoding="utf-8",
    ) as file:
        json.dump(
            data,
            file,
            ensure_ascii=False,
            allow_nan=False,
            indent=None if compact else 2,
            separators=(
                (",", ":")
                if compact
                else None
            ),
        )

        file.write("\n")


# Print processing statistics
def print_summary(metadata):
    print("\n" + "=" * 60)
    print("SHARED TRACK GENERATION COMPLETED")
    print("=" * 60)

    print(
        f"Routes: "
        f"{metadata['routeCount']}"
    )

    print(
        f"Original segment occurrences: "
        f"{metadata['originalSegmentOccurrences']:,}"
    )

    print(
        f"Unique geographic segments: "
        f"{metadata['uniqueSegmentCount']:,}"
    )

    print(
        f"Merged tracks: "
        f"{metadata['mergedTrackCount']:,}"
    )

    print(
        f"Shared tracks: "
        f"{metadata['sharedTrackCount']:,}"
    )

    print(
        f"Multi-color tracks: "
        f"{metadata['multiColorTrackCount']:,}"
    )

    print(
        f"Coordinates: "
        f"{metadata['coordinateCount']:,}"
    )

    print(
        f"Duplicate segment reduction: "
        f"{metadata['duplicateSegmentReductionPercent']:.2f}%"
    )

    print("\nTracks by color count")

    for color_count, count in metadata[
        "tracksByColorCount"
    ].items():
        print(
            f"  {color_count} color(s): "
            f"{count:,} tracks"
        )

    print("\nSegments by color count")

    for color_count, count in metadata[
        "segmentsByColorCount"
    ].items():
        print(
            f"  {color_count} color(s): "
            f"{count:,} segments"
        )

    print("\nValidation: PASSED")

    print(
        f"GeoJSON size: "
        f"{OUTPUT_FILE.stat().st_size / 1024:,.2f} KB"
    )

    print(f"\nGeoJSON: {OUTPUT_FILE}")

    print(f"Metadata: {SOURCE_FILE}")

    print("=" * 60)


# Main processing pipeline
def main():
    print("=" * 60)
    print("NYC SUBWAY SHARED TRACK GENERATOR")
    print("=" * 60)

    DATA_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    print("\nLoading subway route geometry...")

    original_geojson = load_geojson()

    print("\nCollecting unique geographic segments...")

    (
        segments,
        route_metadata,
        total_occurrences,
    ) = collect_segments(
        original_geojson
    )

    print(
        f"Collected {len(segments):,} "
        f"unique segments."
    )

    print("\nMerging connected geographic segments...")

    shared_tracks = build_shared_tracks(
        segments,
        route_metadata,
    )

    print("\nValidating merged geometry...")

    validated_count = validate_shared_tracks(
        shared_tracks,
        segments,
        route_metadata,
    )

    print(
        f"Validated {validated_count:,} "
        f"geographic segments."
    )

    print("\nBuilding source metadata...")

    metadata = build_metadata(
        shared_tracks,
        segments,
        route_metadata,
        total_occurrences,
    )

    print("\nWriting shared track geometry...")

    write_json(
        OUTPUT_FILE,
        shared_tracks,
        compact=True,
    )

    write_json(
        SOURCE_FILE,
        metadata,
    )

    print_summary(metadata)


if __name__ == "__main__":
    main()
