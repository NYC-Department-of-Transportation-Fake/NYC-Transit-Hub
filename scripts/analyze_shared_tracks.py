
import json

from collections import Counter, defaultdict
from pathlib import Path
from math import radians, sin, cos, asin, sqrt


# Project and geometry paths
PROJECT_ROOT = Path(__file__).resolve().parents[1]

GEOJSON_FILE = (
    PROJECT_ROOT
    / "frontend"
    / "public"
    / "data"
    / "subway-routes.geojson"
)


# Load existing subway geometry
def load_geojson():
    if not GEOJSON_FILE.is_file():
        raise FileNotFoundError(
            f"Missing geometry file: {GEOJSON_FILE}"
        )

    with GEOJSON_FILE.open(
        "r",
        encoding="utf-8",
    ) as file:
        return json.load(file)


# Normalize a geographic segment in either direction
def segment_key(start, end):
    start = tuple(start)
    end = tuple(end)

    return min(
        (start, end),
        (end, start),
    )


# Calculate geographic segment length in meters
def segment_length(start, end):
    lon1, lat1 = map(radians, start)
    lon2, lat2 = map(radians, end)

    dlon = lon2 - lon1
    dlat = lat2 - lat1

    a = (
        sin(dlat / 2) ** 2
        + cos(lat1)
        * cos(lat2)
        * sin(dlon / 2) ** 2
    )

    a = min(1.0, max(0.0, a))

    return 6371000 * 2 * asin(sqrt(a))


# Build a segment-to-route mapping
def collect_segments(geojson):
    segments = defaultdict(
        lambda: {
            "routes": set(),
            "colors": set(),
        }
    )

    total_occurrences = 0

    for feature in geojson["features"]:
        properties = feature["properties"]

        route_id = properties["routeId"]
        color = properties["color"]

        for line in feature["geometry"]["coordinates"]:
            for start, end in zip(line, line[1:]):
                if start == end:
                    continue

                key = segment_key(start, end)

                segments[key]["routes"].add(route_id)
                segments[key]["colors"].add(color)

                total_occurrences += 1

    return segments, total_occurrences


# Analyze exact shared geographic segments
def analyze_segments(segments, total_occurrences):
    route_distribution = Counter()
    color_distribution = Counter()
    route_combinations = Counter()

    shared_count = 0
    multi_color_count = 0
    same_color_shared_count = 0

    total_length = 0.0
    shared_length = 0.0
    multi_color_length = 0.0

    for segment, information in segments.items():
        routes = information["routes"]
        colors = information["colors"]

        route_count = len(routes)
        color_count = len(colors)

        length = segment_length(*segment)

        total_length += length

        route_distribution[route_count] += 1
        color_distribution[color_count] += 1

        if route_count > 1:
            shared_count += 1
            shared_length += length

            combination = tuple(sorted(routes))

            route_combinations[combination] += 1

            if color_count == 1:
                same_color_shared_count += 1

        if color_count > 1:
            multi_color_count += 1
            multi_color_length += length

    unique_count = len(segments)

    print("\n" + "=" * 60)
    print("SUBWAY SHARED TRACK ANALYSIS")
    print("=" * 60)

    print("\nGeneral statistics")
    print("-" * 60)

    print(
        f"Total segment occurrences: "
        f"{total_occurrences:,}"
    )

    print(
        f"Unique geographic segments: "
        f"{unique_count:,}"
    )

    print(
        f"Shared route segments: "
        f"{shared_count:,}"
    )

    print(
        f"Same-color shared segments: "
        f"{same_color_shared_count:,}"
    )

    print(
        f"Multi-color shared segments: "
        f"{multi_color_count:,}"
    )

    if unique_count:
        print(
            f"Shared segment percentage: "
            f"{shared_count / unique_count * 100:.2f}%"
        )

        print(
            f"Multi-color segment percentage: "
            f"{multi_color_count / unique_count * 100:.2f}%"
        )

    print("\nGeographic segment lengths")
    print("-" * 60)

    print(
        f"Total unique segment length: "
        f"{total_length / 1000:.2f} km"
    )

    print(
        f"Shared segment length: "
        f"{shared_length / 1000:.2f} km"
    )

    print(
        f"Multi-color segment length: "
        f"{multi_color_length / 1000:.2f} km"
    )

    if total_length:
        print(
            f"Shared length percentage: "
            f"{shared_length / total_length * 100:.2f}%"
        )

        print(
            f"Multi-color length percentage: "
            f"{multi_color_length / total_length * 100:.2f}%"
        )

    print("\nRoutes per segment")
    print("-" * 60)

    for count, frequency in sorted(
        route_distribution.items()
    ):
        print(
            f"{count} route(s): {frequency:,} segments"
        )

    print("\nColors per segment")
    print("-" * 60)

    for count, frequency in sorted(
        color_distribution.items()
    ):
        print(
            f"{count} color(s): {frequency:,} segments"
        )

    print("\nTop shared route combinations")
    print("-" * 60)

    for routes, frequency in (
        route_combinations.most_common(25)
    ):
        print(
            f"{', '.join(routes)}: "
            f"{frequency:,} segments"
        )

    print("\n" + "=" * 60)
    print("Analysis completed successfully")
    print("=" * 60)


# Main analysis pipeline
def main():
    print("Loading subway route geometry...")

    geojson = load_geojson()

    print(
        f"Loaded {len(geojson['features'])} routes."
    )

    print("Collecting geographic segments...")

    segments, total_occurrences = collect_segments(
        geojson
    )

    analyze_segments(
        segments,
        total_occurrences,
    )


if __name__ == "__main__":
    main()
