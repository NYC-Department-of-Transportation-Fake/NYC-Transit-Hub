package com.nyctransithub.backend.transit.service;

import com.nyctransithub.backend.transit.data.StaticTransitDataLoader;
import com.nyctransithub.backend.transit.data.TransitDataStore;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.json.JsonMapper;
import static org.junit.jupiter.api.Assertions.*;

class JourneyServiceTests {
    private final JourneyService service;

    JourneyServiceTests() throws Exception {
        var loader = new StaticTransitDataLoader(JsonMapper.builder().build());
        service = new JourneyService(new TransitDataStore(loader, new ClassPathResource("journey-test.json")));
    }

    @Test
    void separatesExpressAndLocalAndRejectsReverseAndDisconnectedBranches() {
        var options = service.plan("A", "C");
        assertEquals(2, options.size());
        assertEquals(1, options.getFirst().totalStops());
        assertEquals(2, options.getLast().totalStops());
        assertTrue(service.plan("C", "A").isEmpty());
        assertTrue(service.plan("A", "F").isEmpty());
    }

    @Test
    void allowsOnlyDirectedTransfersAndCountsRidingIntervals() {
        var first = service.plan("A", "E").getFirst();
        assertEquals(1, first.transfers());
        assertEquals(2, first.totalStops());
        assertEquals("C", first.legs().getFirst().to().id());
        assertEquals("D", first.legs().getLast().from().id());
        assertEquals(7, first.totalDurationMinutes());
        assertTrue(service.plan("E", "A").isEmpty());
    }
}
