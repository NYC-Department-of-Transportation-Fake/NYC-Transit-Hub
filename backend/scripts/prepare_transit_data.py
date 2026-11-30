"""Build the small static API snapshot from MTA's regular subway GTFS ZIP.

Usage: python scripts/prepare_transit_data.py path/to/gtfs_subway.zip
Python is only needed to refresh data, not to build or run the backend.
"""

import argparse
from collections import defaultdict
import csv
import hashlib
import io
import json
from datetime import datetime, timezone
from pathlib import Path
from zipfile import ZipFile

SOURCE_URL = "https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip"


def rows(archive, name):
    with archive.open(name) as source:
        yield from csv.DictReader(io.TextIOWrapper(source, encoding="utf-8-sig", newline=""))


def unique_rows(archive, name, key):
    result = {}
    for item in rows(archive, name):
        identifier = item[key]
        if not identifier or identifier in result:
            raise ValueError(f"Missing or duplicate {key} in {name}: {identifier}")
        result[identifier] = item
    return result


def seconds(value):
    hours, minutes, secs = map(int, value.split(":"))
    if hours < 0 or not 0 <= minutes < 60 or not 0 <= secs < 60:
        raise ValueError(f"Invalid service-day time: {value}")
    return hours * 3600 + minutes * 60 + secs


def build_route_patterns(archive, trips, stops, stations):
    by_trip = defaultdict(list)
    for row in rows(archive, "stop_times.txt"):
        trip_id, stop_id = row["trip_id"], row["stop_id"]
        stations[stops[stop_id]["stationId"]]["routeIds"].add(trips[trip_id]["route_id"])
        by_trip[trip_id].append((int(row["stop_sequence"]), stop_id,
                                 seconds(row["arrival_time"]), seconds(row["departure_time"])))

    groups = defaultdict(list)
    for trip_id, calls in by_trip.items():
        calls.sort()
        if any(a[0] == b[0] or a[3] > b[2] for a, b in zip(calls, calls[1:])):
            raise ValueError(f"Invalid stop order or times for {trip_id}")
        if any(arr > dep for _, _, arr, dep in calls):
            raise ValueError(f"Departure before arrival for {trip_id}")
        trip = trips[trip_id]
        key = trip["route_id"], trip.get("direction_id", ""), tuple(call[1] for call in calls)
        groups[key].append((calls[-1][2] - calls[0][3], trip_id))

    patterns = []
    for (route, direction, stop_ids), candidates in sorted(groups.items()):
        # Use an actual trip with median end-to-end running time for this pattern.
        _, trip_id = sorted(candidates)[len(candidates) // 2]
        calls = by_trip[trip_id]
        start = calls[0][2]
        patterns.append({"routeId": route, "directionId": direction, "stopIds": stop_ids,
                         "arrivals": [c[2] - start for c in calls],
                         "departures": [c[3] - start for c in calls]})
    return patterns


def build_transfers(archive, stops, stations):
    # MTA supplies directed station-to-station rules. Expand to boarding stops.
    rules = {}
    for row in rows(archive, "transfers.txt"):
        if any(row.get(field) for field in ("from_route_id", "to_route_id", "from_trip_id", "to_trip_id")):
            raise ValueError("Unsupported route-specific or trip-specific transfer")
        source, target = row["from_stop_id"], row["to_stop_id"]
        sources = [source] if source in stops else stations[source]["stopIds"]
        targets = [target] if target in stops else stations[target]["stopIds"]
        specificity = int(source in stops) + int(target in stops)
        kind = int(row["transfer_type"] or 0)
        if kind not in (0, 1, 2, 3):
            raise ValueError(f"Unsupported transfer type: {kind}")
        duration = int(row["min_transfer_time"]) if kind == 2 else 0
        for a in sources:
            for b in targets:
                pair = (a, b)
                previous = rules.get(pair)
                if previous is None or specificity > previous[0]:
                    rules[pair] = (specificity, kind, duration)
                elif specificity == previous[0] and previous[1:] != (kind, duration):
                    raise ValueError(f"Conflicting transfer rules for {pair}")
    return [{"fromStopId": a, "toStopId": b, "minimumSeconds": duration}
            for (a, b), (_, kind, duration) in sorted(rules.items()) if kind != 3]


def build_snapshot(archive):
    source_stops = unique_rows(archive, "stops.txt", "stop_id")
    source_routes = unique_rows(archive, "routes.txt", "route_id")
    trips = unique_rows(archive, "trips.txt", "trip_id")
    stations = {
        key: {
            "id": key, "name": item["stop_name"],
            "latitude": float(item["stop_lat"]), "longitude": float(item["stop_lon"]),
            "routeIds": set(), "stopIds": [],
        }
        for key, item in source_stops.items() if item.get("location_type") == "1"
    }
    stops = {}
    for key, item in source_stops.items():
        if item.get("location_type", "") not in ("", "0"):
            continue
        parent = item.get("parent_station")
        if parent not in stations:
            raise ValueError(f"Stop {key} has unknown parent station {parent}")
        # GTFS parent relationships are authoritative; never merge by station name.
        stops[key] = {"id": key, "stationId": parent, "directionLabel": None}
        stations[parent]["stopIds"].append(key)

    for trip in trips.values():
        if trip["route_id"] not in source_routes:
            raise ValueError(f"Trip references unknown route {trip['route_id']}")
    patterns = build_route_patterns(archive, trips, stops, stations)
    transfers = build_transfers(archive, stops, stations)
    if not stations or not stops or not source_routes:
        raise ValueError("Empty transit dataset")
    for station in stations.values():
        station["routeIds"] = sorted(station["routeIds"])
        station["stopIds"].sort()
    routes = [{
        "id": key, "shortName": item["route_short_name"], "longName": item["route_long_name"],
        "color": item.get("route_color") or "FFFFFF",
        "textColor": item.get("route_text_color") or "000000",
    } for key, item in sorted(source_routes.items())]
    return {
        "stations": [stations[key] for key in sorted(stations)],
        "stops": [stops[key] for key in sorted(stops)],
        "routes": routes,
        "patterns": patterns,
        "transfers": transfers,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip_path", type=Path)
    args = parser.parse_args()
    with ZipFile(args.zip_path) as archive:
        snapshot = build_snapshot(archive)
        feed_info = list(rows(archive, "feed_info.txt")) if "feed_info.txt" in archive.namelist() else []
    output = Path(__file__).resolve().parents[1] / "src/main/resources/data"
    output.mkdir(parents=True, exist_ok=True)
    (output / "transit.json").write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    provenance = {
        "sourceUrl": SOURCE_URL,
        "preparedAt": datetime.now(timezone.utc).isoformat(),
        "sourceSha256": hashlib.sha256(args.zip_path.read_bytes()).hexdigest(),
        "feedInfo": feed_info,
        "note": "Scheduled route patterns and representative running times; no realtime service or wait-time prediction.",
    }
    (output / "transit-source.json").write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
    print(f"Prepared {len(snapshot['stations'])} stations, {len(snapshot['stops'])} stops, {len(snapshot['routes'])} routes")


if __name__ == "__main__":
    main()
