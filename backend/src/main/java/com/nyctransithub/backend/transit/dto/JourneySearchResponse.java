package com.nyctransithub.backend.transit.dto;

import com.nyctransithub.backend.transit.model.Station;
import java.util.List;

public record JourneySearchResponse(List<JourneyDto> journeys) {
    public record JourneyStationDto(String id, String name, double latitude, double longitude) {
        public JourneyStationDto(Station s) { this(s.id(), s.name(), s.latitude(), s.longitude()); }
    }

    public record JourneyLegDto(String routeId, JourneyStationDto from, JourneyStationDto to,
            List<JourneyStationDto> stops, int durationMinutes) {}

    public record JourneyDto(String id, JourneyStationDto from, JourneyStationDto to, int totalDurationMinutes,
            int totalStops, int transfers, List<JourneyLegDto> legs) {}
}
