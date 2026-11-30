package com.nyctransithub.backend.transit.model;

import java.util.List;

/** A directed sequence of boarding stops with offsets in seconds from one representative trip. */
public record RoutePattern(String routeId, String directionId, List<String> stopIds,
        List<Integer> arrivals, List<Integer> departures) {
    public RoutePattern {
        stopIds = List.copyOf(stopIds);
        arrivals = List.copyOf(arrivals);
        departures = List.copyOf(departures);
    }
}
