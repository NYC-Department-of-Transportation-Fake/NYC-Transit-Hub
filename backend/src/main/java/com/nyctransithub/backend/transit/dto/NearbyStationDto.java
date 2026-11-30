package com.nyctransithub.backend.transit.dto;

import com.nyctransithub.backend.transit.model.Station;
import java.util.List;

public record NearbyStationDto(String id, String name, double latitude, double longitude,
        List<String> routeIds, List<String> stopIds, long distanceMeters) {
    public NearbyStationDto(Station s, double meters) {
        this(s.id(), s.name(), s.latitude(), s.longitude(), s.routeIds(), s.stopIds(), Math.round(meters));
    }
}
