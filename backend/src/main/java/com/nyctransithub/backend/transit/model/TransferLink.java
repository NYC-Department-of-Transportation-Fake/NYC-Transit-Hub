package com.nyctransithub.backend.transit.model;

public record TransferLink(String fromStopId, String toStopId, int minimumSeconds) {}
