import { useMemo } from "react";

import { Pane, Polyline, Tooltip } from "react-leaflet";

import type { LatLngTuple, PathOptions } from "leaflet";

import type { SubwayRouteFeatureCollection } from "../types/routeGeometry";

import { getRouteTextColor } from "../services/transitPresentation";

// Subway route layer properties
interface SubwayRouteLayerProps {
  geometry: SubwayRouteFeatureCollection;
  selectedRouteId?: string;
  visible?: boolean;
  highlightSelected?: boolean;
}

// Internal Leaflet-ready route geometry
interface RenderableRoute {
  routeId: string;
  shortName: string;
  longName: string;
  color: string;
  positions: LatLngTuple[][];
}

// Shared subway route tooltip
function RouteTooltip({ route }: { route: RenderableRoute }) {
  return (
    <Tooltip pane="tooltipPane" sticky direction="top" opacity={1}>
      <div className="flex items-center gap-2">
        <span
          className="inline-flex min-h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold"
          style={{
            backgroundColor: route.color,
            color: getRouteTextColor(route.routeId),
          }}
        >
          {route.shortName}
        </span>

        <span className="font-medium">{route.longName}</span>
      </div>
    </Tooltip>
  );
}

// Subway network visualization layer
export default function SubwayRouteLayer({
  geometry,
  selectedRouteId = "",
  visible = true,
  highlightSelected = true,
}: SubwayRouteLayerProps) {
  // Convert GeoJSON coordinates into Leaflet coordinates.
  // GeoJSON: [longitude, latitude]
  // Leaflet: [latitude, longitude]
  const routes = useMemo<RenderableRoute[]>(() => {
    return geometry.features.map((feature) => ({
      routeId: feature.properties.routeId,

      shortName: feature.properties.shortName,

      longName: feature.properties.longName,

      color: feature.properties.color,

      positions: feature.geometry.coordinates.map((line) =>
        line.map(([longitude, latitude]): LatLngTuple => [latitude, longitude]),
      ),
    }));
  }, [geometry]);

  // Normalize selected route ID
  const normalizedRouteId = selectedRouteId.trim().toUpperCase();

  // Find the selected route
  const selectedRoute = useMemo(() => {
    return routes.find((route) => route.routeId === normalizedRouteId);
  }, [routes, normalizedRouteId]);

  // Enable highlighting only for an existing route
  const hasSelection = highlightSelected && Boolean(selectedRoute);

  // Separate the selected route from background routes
  const backgroundRoutes = useMemo(() => {
    if (!hasSelection) {
      return routes;
    }

    return routes.filter((route) => route.routeId !== normalizedRouteId);
  }, [routes, normalizedRouteId, hasSelection]);

  // Do not render the network when the layer is hidden
  if (!visible) {
    return null;
  }

  return (
    <>
      {/* Normal and dimmed subway routes */}
      <Pane name="subway-background-routes" style={{ zIndex: 410 }}>
        {backgroundRoutes.map((route) => {
          const isDimmed = hasSelection;

          const pathOptions: PathOptions = {
            color: route.color,

            weight: 3.5,

            opacity: isDimmed ? 0.12 : 0.85,

            lineCap: "round",

            lineJoin: "round",

            interactive: !isDimmed,

            bubblingMouseEvents: !isDimmed,

            className: "subway-route-path",
          };

          return (
            <Polyline
              key={`${route.routeId}-${isDimmed ? "dimmed" : "normal"}`}
              positions={route.positions}
              pathOptions={pathOptions}
              smoothFactor={1}
            >
              {!isDimmed && <RouteTooltip route={route} />}
            </Polyline>
          );
        })}
      </Pane>

      {/* Selected subway route */}
      <Pane name="subway-selected-route" style={{ zIndex: 415 }}>
        {hasSelection && selectedRoute && (
          <>
            {/* White outline beneath the selected route */}
            <Polyline
              key={`${selectedRoute.routeId}-outline`}
              positions={selectedRoute.positions}
              pathOptions={{
                color: "#FFFFFF",

                weight: 9,

                opacity: 0.95,

                lineCap: "round",

                lineJoin: "round",

                interactive: false,

                bubblingMouseEvents: false,
              }}
              smoothFactor={1}
            />

            {/* Highlighted route */}
            <Polyline
              key={`${selectedRoute.routeId}-highlight`}
              positions={selectedRoute.positions}
              pathOptions={{
                color: selectedRoute.color,

                weight: 6,

                opacity: 1,

                lineCap: "round",

                lineJoin: "round",

                interactive: true,

                bubblingMouseEvents: true,

                className: "subway-route-path",
              }}
              smoothFactor={1}
            >
              <RouteTooltip route={selectedRoute} />
            </Polyline>
          </>
        )}
      </Pane>
    </>
  );
}
