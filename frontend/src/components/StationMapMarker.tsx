import { useState, type ReactNode } from "react";

import { CircleMarker, Popup, useMapEvents } from "react-leaflet";

import type { LatLngTuple } from "leaflet";

// Station marker properties
interface StationMapMarkerProps {
  center: LatLngTuple;
  children: ReactNode;
}

// Marker size configuration
interface MarkerSize {
  radius: number;
  hitRadius: number;
  weight: number;
}

// Adjust marker size according to map zoom
function getMarkerSize(zoom: number): MarkerSize {
  if (zoom <= 10) {
    return {
      radius: 2.5,
      hitRadius: 4,
      weight: 1.2,
    };
  }

  if (zoom <= 11) {
    return {
      radius: 3,
      hitRadius: 5,
      weight: 1.5,
    };
  }

  if (zoom <= 12) {
    return {
      radius: 4,
      hitRadius: 8,
      weight: 1.8,
    };
  }

  if (zoom <= 14) {
    return {
      radius: 4,
      hitRadius: 10,
      weight: 1.8,
    };
  }

  return {
    radius: 5,
    hitRadius: 13,
    weight: 2,
  };
}

// Adaptive subway station marker
export default function StationMapMarker({
  center,
  children,
}: StationMapMarkerProps) {
  const [isHovered, setIsHovered] = useState(false);

  const map = useMapEvents({
    zoomend: () => {
      setZoom(map.getZoom());
    },
  });

  const [zoom, setZoom] = useState(() => map.getZoom());

  const size = getMarkerSize(zoom);

  return (
    <>
      {/* Transparent interaction area */}
      <CircleMarker
        center={center}
        radius={size.hitRadius}
        pathOptions={{
          stroke: false,
          fill: true,
          fillColor: "#57068C",
          fillOpacity: 0,
          interactive: true,
          bubblingMouseEvents: false,
          className: "subway-station-hit-area",
        }}
        eventHandlers={{
          mouseover: () => {
            setIsHovered(true);
          },

          mouseout: () => {
            setIsHovered(false);
          },

          popupclose: () => {
            setIsHovered(false);
          },
        }}
      >
        {/* Use the default popup pane */}
        <Popup pane="popupPane" minWidth={180} maxWidth={260}>
          {children}
        </Popup>
      </CircleMarker>

      {/* Visible station marker */}
      <CircleMarker
        center={center}
        radius={size.radius}
        pathOptions={{
          color: "#57068C",

          fillColor: isHovered ? "#F3E8FF" : "#FFFFFF",

          fillOpacity: 1,

          weight: isHovered ? size.weight + 0.8 : size.weight,

          interactive: false,

          bubblingMouseEvents: false,

          className: "subway-station-visible",
        }}
      />
    </>
  );
}
