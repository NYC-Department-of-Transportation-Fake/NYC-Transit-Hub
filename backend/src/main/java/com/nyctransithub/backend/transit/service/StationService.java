package com.nyctransithub.backend.transit.service;

import com.nyctransithub.backend.common.ResourceNotFoundException;
import com.nyctransithub.backend.transit.data.TransitDataStore;
import com.nyctransithub.backend.transit.dto.StationDetailDto;
import com.nyctransithub.backend.transit.model.Station;
import com.nyctransithub.backend.transit.dto.NearbyStationDto;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

@Service
public class StationService {
    private final TransitDataStore store;
    private final RouteService routes;

    public StationService(TransitDataStore store, RouteService routes) {
        this.store = store;
        this.routes = routes;
    }

    public List<Station> searchStations(String query, String routeId) {
        String nameFilter = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        String routeFilter = routeId == null ? "" : routeId.trim();
        if (!routeFilter.isEmpty()) {
            routes.getRoute(routeFilter);
        }
        return store.stations().stream()
                .filter(station -> station.name().toLowerCase(Locale.ROOT).contains(nameFilter))
                .filter(station -> routeFilter.isEmpty() || station.routeIds().contains(routeFilter))
                .sorted(Comparator.comparing(Station::name).thenComparing(Station::id))
                .toList();
    }

    public List<NearbyStationDto> findNearbyStations(double lat, double lon, int limit) {
        if (!Double.isFinite(lat) || Math.abs(lat) > 90 || !Double.isFinite(lon)
                || Math.abs(lon) > 180 || limit < 1 || limit > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid coordinates or limit");
        }
        record Distance(Station station, double meters) {}
        return store.stations().stream()
                .map(s -> new Distance(s, distanceMeters(lat, lon, s)))
                .sorted(Comparator.comparingDouble(Distance::meters).thenComparing(d -> d.station().id()))
                .limit(limit).map(d -> new NearbyStationDto(d.station(), d.meters())).toList();
    }

    private static double distanceMeters(double lat, double lon, Station station) {
        double dy = Math.sin(Math.toRadians(station.latitude() - lat) / 2);
        double dx = Math.sin(Math.toRadians(station.longitude() - lon) / 2);
        double a = dy * dy + Math.cos(Math.toRadians(lat)) * Math.cos(Math.toRadians(station.latitude())) * dx * dx;
        return 12_742_000 * Math.asin(Math.sqrt(Math.clamp(a, 0, 1)));
    }

    public StationDetailDto getStation(String stationId) {
        Station station = store.station(stationId);
        if (station == null) {
            throw new ResourceNotFoundException("STATION_NOT_FOUND", "Station does not exist.");
        }
        return new StationDetailDto(station.id(), station.name(), station.latitude(), station.longitude(),
                station.routeIds(), station.stopIds().stream().map(store::stop).toList());
    }
}
