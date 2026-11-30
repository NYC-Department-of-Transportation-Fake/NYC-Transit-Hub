package com.nyctransithub.backend.transit.service;

import com.nyctransithub.backend.common.ResourceNotFoundException;
import com.nyctransithub.backend.transit.data.TransitDataStore;
import com.nyctransithub.backend.transit.dto.JourneySearchResponse.*;
import com.nyctransithub.backend.transit.model.RoutePattern;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class JourneyService {
    private final TransitDataStore store;

    public JourneyService(TransitDataStore store) { this.store = store; }

    private record Ride(RoutePattern pattern, int start, int end) {
        String stop(int index) { return pattern.stopIds().get(index); }
        int seconds() { return pattern.arrivals().get(end) - pattern.departures().get(start); }
    }

    public List<JourneyDto> plan(String from, String to) {
        if (from.isBlank() || to.isBlank() || from.equals(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select two distinct stations");
        }
        if (store.station(from) == null || store.station(to) == null) {
            throw new ResourceNotFoundException("STATION_NOT_FOUND", "Station does not exist.");
        }
        if (!store.hasRoutePatterns()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Route patterns unavailable");
        }

        Map<String, JourneyDto> results = new HashMap<>();
        var finalRides = indexRidesTo(to);
        for (var call : store.callsAt(from)) {
            var pattern = call.pattern();
            for (int i = call.index() + 1; i < pattern.stopIds().size(); i++) {
                Ride first = new Ride(pattern, call.index(), i);
                String stop = first.stop(i);
                if (store.stop(stop).stationId().equals(to)) {
                    addJourney(results, List.of(first), 0);
                    break;
                }
                for (var link : store.transfersFrom(stop)) {
                    for (Ride second : finalRides.getOrDefault(link.toStopId(), List.of())) {
                        if (first.pattern() != second.pattern()) {
                            addJourney(results, List.of(first, second), link.minimumSeconds());
                        }
                    }
                }
            }
        }
        return results.values().stream().sorted(Comparator.comparingInt(JourneyDto::transfers)
                .thenComparingInt(JourneyDto::totalStops).thenComparingInt(JourneyDto::totalDurationMinutes)
                .thenComparing(JourneyDto::id)).toList();
    }

    // Index upstream boarding stops only. Separate branch and express patterns stay separate.
    private Map<String, List<Ride>> indexRidesTo(String destination) {
        Map<String, List<Ride>> rides = new HashMap<>();
        for (var call : store.callsAt(destination)) {
            for (int i = 0; i < call.index(); i++) {
                Ride ride = new Ride(call.pattern(), i, call.index());
                rides.computeIfAbsent(ride.stop(i), k -> new ArrayList<>()).add(ride);
            }
        }
        return rides;
    }

    private void addJourney(Map<String, JourneyDto> results, List<Ride> rides, int transferSeconds) {
        List<JourneyLegDto> legs = new ArrayList<>();
        Set<String> visited = new HashSet<>();
        String previous = null;
        StringJoiner key = new StringJoiner("|");
        int totalStops = 0;
        int totalSeconds = transferSeconds;
        for (Ride ride : rides) {
            List<JourneyStationDto> stations = new ArrayList<>();
            key.add(ride.pattern().routeId());
            for (int i = ride.start(); i <= ride.end(); i++) {
                String id = store.stop(ride.stop(i)).stationId();
                // Two legs may meet at the same station. Other revisits are pointless detours.
                if (!(i == ride.start() && id.equals(previous)) && !visited.add(id)) return;
                stations.add(new JourneyStationDto(store.station(id)));
                previous = id;
                key.add(id);
            }
            totalSeconds += ride.seconds();
            totalStops += ride.end() - ride.start();
            legs.add(new JourneyLegDto(ride.pattern().routeId(), stations.getFirst(), stations.getLast(),
                    stations, minutes(ride.seconds())));
        }
        String id = UUID.nameUUIDFromBytes(key.toString().getBytes(StandardCharsets.UTF_8)).toString();
        JourneyDto journey = new JourneyDto(id, legs.getFirst().from(), legs.getLast().to(),
                minutes(totalSeconds), totalStops, legs.size() - 1, legs);
        results.merge(id, journey, (a, b) -> a.totalDurationMinutes() <= b.totalDurationMinutes() ? a : b);
    }

    private static int minutes(int seconds) { return Math.ceilDiv(seconds, 60); }
}
