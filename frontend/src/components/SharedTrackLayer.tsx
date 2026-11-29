import { useMemo, useState } from "react";

import { Pane, Polyline, Tooltip, useMapEvents } from "react-leaflet";

import { useTranslation } from "react-i18next";

import type { LatLngTuple, PathOptions } from "leaflet";

import type { SharedTrackFeatureCollection } from "../types/sharedTrackGeometry";

import {
  getSharedTrackStyle,
  offsetTrackCoordinates,
  toLatLngCoordinates,
} from "../services/sharedTrackPresentation";

import { buildSharedTrackTopology } from "../services/sharedTrackTopology";

import { buildSharedTrackContinuity } from "../services/sharedTrackContinuity";

import {
  buildSharedTrackTransitions,
  applyTrackTransitions,
  getBandKey,
} from "../services/sharedTrackTransitions";

import { RouteBadgeGroup } from "./ui/RouteBadge";

// Enable junction-aware color band transitions
const ENABLE_JUNCTION_TRANSITIONS = true;

// Shared track layer properties
interface SharedTrackLayerProps {
  geometry: SharedTrackFeatureCollection;
  visible?: boolean;
}

// Individual color band
interface RenderableColorBand {
  color: string;
  positions: LatLngTuple[];
  weight: number;
}

// Leaflet-ready shared track
interface RenderableSharedTrack {
  id: string;
  routeIds: string[];
  routeCount: number;
  colorCount: number;
  positions: LatLngTuple[];
  totalWidth: number;
  bands: RenderableColorBand[];
}

// Shared track tooltip
function SharedTrackTooltip({ track }: { track: RenderableSharedTrack }) {
  const { t } = useTranslation();

  return (
    <Tooltip pane="tooltipPane" sticky direction="top" opacity={1}>
      <div className="min-w-0">
        {/* Tooltip heading */}
        <p className="!my-1 text-xs font-semibold text-app-muted">
          {t("map.sharedTrackRoutes", {
            defaultValue: "Subway Routes",
          })}
        </p>

        {/* All routes serving this geographic segment */}
        <RouteBadgeGroup routeIds={track.routeIds} size="sm" />
      </div>
    </Tooltip>
  );
}

// Shared subway network visualization
export default function SharedTrackLayer({
  geometry,
  visible = true,
}: SharedTrackLayerProps) {
  // Track the current map zoom
  const map = useMapEvents({
    zoomend: () => {
      setZoom(map.getZoom());
    },
  });

  const [zoom, setZoom] = useState(() => map.getZoom());

  // Build geographic topology when geometry changes
  const topology = useMemo(
    () => buildSharedTrackTopology(geometry),
    [geometry],
  );

  // Build route-aware color continuity
  const continuity = useMemo(
    () => buildSharedTrackContinuity(map, topology),
    [map, topology],
  );

  // Calculate junction transitions for the current zoom
  const transitions = useMemo(() => {
    if (!ENABLE_JUNCTION_TRANSITIONS) {
      return new Map();
    }

    return buildSharedTrackTransitions(map, geometry, continuity, zoom);
  }, [map, geometry, continuity, zoom]);

  // Calculate visible color bands
  const tracks = useMemo<RenderableSharedTrack[]>(() => {
    return geometry.features.map((feature) => {
      const properties = feature.properties;

      const coordinates = feature.geometry.coordinates;

      const style = getSharedTrackStyle(properties.colorCount, zoom);

      // Preserve the original geographic centerline
      const positions = toLatLngCoordinates(coordinates);

      // Create one parallel band for each unique color
      const bands: RenderableColorBand[] = properties.colorGroups.map(
        (group, index) => {
          // Calculate the standard parallel path
          const basePositions = offsetTrackCoordinates(
            map,
            coordinates,
            style.offsets[index],
            zoom,
          );

          // Find the endpoint transition for this band
          const transition = transitions.get(
            getBandKey(feature.id, group.color),
          );

          // Apply smooth junction alignment
          const adjustedPositions = applyTrackTransitions(
            map,
            basePositions,
            transition,
            zoom,
          );

          return {
            color: group.color,

            positions: adjustedPositions,

            weight: style.colorWidth + (properties.colorCount > 1 ? 0.08 : 0),
          };
        },
      );

      return {
        id: feature.id,

        routeIds: properties.routeIds,

        routeCount: properties.routeCount,

        colorCount: properties.colorCount,

        positions,

        totalWidth: style.totalWidth,

        bands,
      };
    });
  }, [geometry, map, zoom, transitions]);

  // Do not render the shared network when hidden
  if (!visible) {
    return null;
  }

  return (
    <>
      {/* Visible subway color bands */}
      <Pane name="subway-shared-tracks" style={{ zIndex: 410 }}>
        {tracks.map((track) =>
          track.bands.map((band, index) => {
            const pathOptions: PathOptions = {
              color: band.color,

              weight: band.weight,

              opacity: 1,

              lineCap: "round",

              lineJoin: "round",

              interactive: false,

              bubblingMouseEvents: false,

              className: "subway-shared-track-band",
            };

            return (
              <Polyline
                key={`${track.id}-band-${index}`}
                positions={band.positions}
                pathOptions={pathOptions}
                smoothFactor={0}
              />
            );
          }),
        )}
      </Pane>

      {/* Transparent interaction paths */}
      <Pane name="subway-shared-track-interactions" style={{ zIndex: 412 }}>
        {tracks.map((track) => {
          const interactionWidth = Math.max(8, track.totalWidth + 2);

          const pathOptions: PathOptions = {
            color: "#000000",

            weight: interactionWidth,

            opacity: 0,

            lineCap: "round",

            lineJoin: "round",

            interactive: true,

            bubblingMouseEvents: true,

            className: "subway-route-path subway-shared-track-hit-area",
          };

          return (
            <Polyline
              key={`${track.id}-interaction`}
              positions={track.positions}
              pathOptions={pathOptions}
              smoothFactor={0}
            >
              <SharedTrackTooltip track={track} />
            </Polyline>
          );
        })}
      </Pane>
    </>
  );
}
