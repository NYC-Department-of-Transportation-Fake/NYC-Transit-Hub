package com.nyctransithub.backend.transit.controller;

import com.nyctransithub.backend.transit.dto.JourneySearchResponse;
import com.nyctransithub.backend.transit.service.JourneyService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class JourneyController {
    private final JourneyService service;

    public JourneyController(JourneyService service) { this.service = service; }

    @GetMapping("/api/journeys")
    public JourneySearchResponse search(@RequestParam String from, @RequestParam String to) {
        return new JourneySearchResponse(service.plan(from, to));
    }
}
