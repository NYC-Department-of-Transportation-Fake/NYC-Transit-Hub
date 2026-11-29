import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";

import { MapContainer, Pane, TileLayer } from "react-leaflet";

import { fetchRoutes, fetchStations } from "../services/transit";

import { useSubwayGeometry } from "../hooks/useSubwayGeometry";
import { useSharedTrackGeometry } from "../hooks/useSharedTrackGeometry";

import type {
  JourneyNavigationState,
  JourneyStationSelection,
} from "../types/journey";

import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";
import { RouteBadgeGroup } from "../components/ui/RouteBadge";

import SubwayRouteLayer from "../components/SubwayRouteLayer";
import SharedTrackLayer from "../components/SharedTrackLayer";
import StationMapMarker from "../components/StationMapMarker";

import "leaflet/dist/leaflet.css";

// Subway map page
export default function MapPage() {
  const { t, i18n } = useTranslation();

  const [routeId, setRouteId] = useState("");

  // Map layer visibility
  const [showRoutes, setShowRoutes] = useState(true);
  const [showStations, setShowStations] = useState(true);

  const navigate = useNavigate();

  // Temporary bilingual labels for new map features
  const isChinese = (i18n.resolvedLanguage ?? i18n.language)
    .toLowerCase()
    .startsWith("zh");

  const labels = {
    mapLayers: isChinese ? "地图图层" : "Map Layers",

    showRoutes: isChinese ? "显示地铁线路" : "Show Subway Routes",

    showStations: isChinese ? "显示地铁站点" : "Show Stations",

    loadingGeometry: isChinese
      ? "正在加载地铁线路..."
      : "Loading subway routes...",

    geometryUnavailable: isChinese
      ? "暂时无法加载地铁线路。"
      : "Subway route geometry is unavailable.",

    loadingSharedTracks: isChinese
      ? "正在加载共享线路路径..."
      : "Loading shared track geometry...",

    sharedTracksUnavailable: isChinese
      ? "共享线路路径暂时无法加载。"
      : "Shared track geometry is unavailable.",

    fallbackGeometry: isChinese
      ? "当前使用原始地铁线路地图。"
      : "The original subway route map is currently displayed.",

    missingGeometry: isChinese
      ? "该线路的地理路径暂不可用，但仍可查看站点。"
      : "Geometry for this route is unavailable. Station locations remain available.",

    routesAvailable: isChinese ? "条线路路径已加载" : "route geometries loaded",

    sharedTracksAvailable: isChinese ? "条合并路径" : "merged tracks",

    routeLegend: isChinese ? "地铁线路" : "Subway Routes",

    sharedTrackLegend: isChinese ? "多色共用路段" : "Shared Route Segments",

    sourceNote: isChinese
      ? "线路路径来自 MTA 官方 GTFS 静态数据，不代表实时运营状态。"
      : "Route geometry is based on official MTA GTFS static data and does not represent real-time service status.",

    sharedTrackNote: isChinese
      ? "共用路段中的不同颜色线路并排显示，相同颜色线路合并显示。"
      : "Overlapping routes with different colors are displayed side by side, while routes sharing the same color are combined.",

    coverageNote: isChinese
      ? "目前尚未包含史坦顿岛铁路的线路路径。"
      : "Staten Island Railway geometry is not included yet.",

    hiddenLayers: isChinese
      ? "线路和站点图层均已隐藏。"
      : "Both subway route and station layers are hidden.",
  };

  // Fetch stations according to the selected subway line
  const stations = useQuery({
    queryKey: ["transit", "stations", "", routeId],

    queryFn: ({ signal }) => fetchStations("", routeId, signal),

    staleTime: 300000,
    retry: 1,
  });

  // Fetch available subway lines
  const routes = useQuery({
    queryKey: ["transit", "routes"],

    queryFn: ({ signal }) => fetchRoutes(signal),

    staleTime: 300000,
    retry: 1,
  });

  // Load original subway route geometry
  const subwayGeometry = useSubwayGeometry();

  // Load optimized shared track geometry
  const sharedTrackGeometry = useSharedTrackGeometry();

  // Determine the current route display mode
  const hasSelectedRoute = routeId !== "";

  // Check whether the selected route has geographic data
  const selectedRouteHasGeometry =
    !hasSelectedRoute ||
    Boolean(
      subwayGeometry.data?.features.some(
        (feature) => feature.properties.routeId === routeId,
      ),
    );

  // Use shared track geometry in All Lines mode
  const useSharedTrackLayer =
    !hasSelectedRoute && Boolean(sharedTrackGeometry.data);

  // Use original geometry for selected routes and fallback rendering
  const useOriginalRouteLayer =
    Boolean(subwayGeometry.data) &&
    (hasSelectedRoute ? selectedRouteHasGeometry : !useSharedTrackLayer);

  // Determine whether fallback geometry is displayed
  const isUsingFallback =
    !hasSelectedRoute && !useSharedTrackLayer && useOriginalRouteLayer;

  // Determine whether any route geometry is available for display
  const hasRenderableGeometry = useSharedTrackLayer || useOriginalRouteLayer;

  // Determine whether the map is waiting for route geometry
  const isGeometryLoading =
    !hasRenderableGeometry &&
    (hasSelectedRoute
      ? subwayGeometry.isPending
      : sharedTrackGeometry.isPending || subwayGeometry.isPending);

  // Determine whether original geometry errors affect the current mode
  const showOriginalGeometryError =
    subwayGeometry.isError && (hasSelectedRoute || !useSharedTrackLayer);

  // Count available route geometries
  const loadedRouteCount =
    subwayGeometry.data?.features.length ??
    (sharedTrackGeometry.data
      ? new Set(
          sharedTrackGeometry.data.features.flatMap(
            (feature) => feature.properties.routeIds,
          ),
        ).size
      : 0);

  // Use a map station as the starting point
  const handleSetAsStart = (station: JourneyStationSelection) => {
    const state: JourneyNavigationState = {
      from: {
        id: station.id,
        name: station.name,
      },
    };

    navigate("/journeys", { state });
  };

  // Use a map station as the destination
  const handleSetAsDestination = (station: JourneyStationSelection) => {
    const state: JourneyNavigationState = {
      to: {
        id: station.id,
        name: station.name,
      },
    };

    navigate("/journeys", { state });
  };

  return (
    <section className="app-page">
      {/* Shared Page Header */}
      <PageHeader title={t("map.title")} description={t("map.description")}>
        <p className="app-helper-text">
          <Trans
            i18nKey="map.instructions"
            components={{
              stationLink: (
                <Link
                  to="/stations"
                  className="font-medium text-nyu underline underline-offset-2 hover:text-nyu-hover focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-nyu"
                />
              ),
            }}
          />
        </p>
      </PageHeader>

      {/* Shared Subway Filter Card */}
      <Card variant="default" padding="md">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          {/* Subway Line Filter */}
          <div className="min-w-0 flex-1">
            <label htmlFor="map-route" className="app-label">
              {t("map.filterByLine")}
            </label>

            <select
              id="map-route"
              value={routeId}
              onChange={(event) => setRouteId(event.target.value)}
              className="app-input mt-2 block sm:max-w-xs"
            >
              <option value="">{t("map.allLines")}</option>

              {routes.data?.data.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.id} · {route.longName}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filter Button */}
          {routeId && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => setRouteId("")}
              className="w-full sm:w-auto"
            >
              {t("map.clearFilter")}
            </Button>
          )}
        </div>

        {/* Map Layer Controls */}
        <fieldset className="mt-4 border-t border-app-border pt-4">
          <legend className="sr-only">{labels.mapLayers}</legend>

          <p aria-hidden="true" className="app-label">
            {labels.mapLayers}
          </p>

          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-4">
            {/* Toggle Subway Routes */}
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-app-border bg-app-surface px-3 py-2 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={showRoutes}
                onChange={(event) => setShowRoutes(event.target.checked)}
                className="h-4 w-4 shrink-0 accent-nyu focus-visible:outline-2 focus-visible:outline-nyu"
              />

              <span className="text-sm font-medium text-app-text">
                {labels.showRoutes}
              </span>
            </label>

            {/* Toggle Subway Stations */}
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-app-border bg-app-surface px-3 py-2 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={showStations}
                onChange={(event) => setShowStations(event.target.checked)}
                className="h-4 w-4 shrink-0 accent-nyu focus-visible:outline-2 focus-visible:outline-nyu"
              />

              <span className="text-sm font-medium text-app-text">
                {labels.showStations}
              </span>
            </label>
          </div>
        </fieldset>

        {/* Route Filter Error */}
        {routes.isError && (
          <div role="alert" className="app-error-panel mt-4">
            <p className="font-medium">{t("map.linesUnavailable")}</p>

            <Button
              variant="secondary"
              size="sm"
              loading={routes.isFetching}
              loadingText={t("map.retrying")}
              onClick={() => void routes.refetch()}
              className="mt-3"
            >
              {t("map.retryLines")}
            </Button>
          </div>
        )}

        {/* Route Geometry Loading */}
        {showRoutes && isGeometryLoading && (
          <div
            role="status"
            className="app-info-panel mt-4 flex items-center gap-3"
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="3"
                className="opacity-25"
              />

              <path
                d="M12 2a10 10 0 0 1 10 10"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>

            <span>
              {hasSelectedRoute
                ? labels.loadingGeometry
                : labels.loadingSharedTracks}
            </span>
          </div>
        )}

        {/* Original Geometry Error */}
        {showRoutes && showOriginalGeometryError && (
          <div role="alert" className="app-error-panel mt-4">
            <p className="font-medium">{labels.geometryUnavailable}</p>

            <Button
              variant="secondary"
              size="sm"
              loading={subwayGeometry.isFetching}
              loadingText={t("map.retrying")}
              onClick={() => void subwayGeometry.refetch()}
              className="mt-3"
            >
              {t("common.retry")}
            </Button>
          </div>
        )}

        {/* Shared Track Geometry Error */}
        {showRoutes && !hasSelectedRoute && sharedTrackGeometry.isError && (
          <div role="alert" className="app-warning-panel mt-4">
            <p className="font-medium">{labels.sharedTracksUnavailable}</p>

            {isUsingFallback && (
              <p className="mt-1 text-sm">{labels.fallbackGeometry}</p>
            )}

            <Button
              variant="secondary"
              size="sm"
              loading={sharedTrackGeometry.isFetching}
              loadingText={t("map.retrying")}
              onClick={() => void sharedTrackGeometry.refetch()}
              className="mt-3"
            >
              {t("common.retry")}
            </Button>
          </div>
        )}

        {/* Missing Geometry for Selected Route */}
        {showRoutes &&
          hasSelectedRoute &&
          subwayGeometry.data &&
          !selectedRouteHasGeometry && (
            <div role="status" className="app-warning-panel mt-4">
              {labels.missingGeometry}
            </div>
          )}

        {/* Hidden Map Layers */}
        {!showRoutes && !showStations && (
          <div role="status" className="app-info-panel mt-4">
            {labels.hiddenLayers}
          </div>
        )}

        {/* Station Loading */}
        {stations.isPending && !stations.isError && (
          <div
            role="status"
            className="app-info-panel mt-4 flex items-center gap-3"
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="3"
                className="opacity-25"
              />

              <path
                d="M12 2a10 10 0 0 1 10 10"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>

            <span>{t("map.loadingStations")}</span>
          </div>
        )}

        {/* Station Error */}
        {stations.isError && (
          <div role="alert" className="app-error-panel mt-4">
            <p className="font-medium">{t("map.stationsUnavailable")}</p>

            <Button
              variant="secondary"
              size="sm"
              loading={stations.isFetching}
              loadingText={t("map.retrying")}
              onClick={() => void stations.refetch()}
              className="mt-3"
            >
              {t("common.retry")}
            </Button>
          </div>
        )}

        {/* Station and Route Statistics */}
        {(stations.data || subwayGeometry.data || sharedTrackGeometry.data) && (
          <div className="mt-4 border-t border-app-border pt-4">
            <div role="status" className="flex flex-wrap items-center gap-2">
              {stations.data && (
                <span className="rounded-full bg-nyu-light px-3 py-1.5 text-sm font-semibold text-nyu">
                  {t("map.stationCount", {
                    count: stations.data.total,
                  })}
                </span>
              )}

              {loadedRouteCount > 0 && (
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-app-text">
                  {loadedRouteCount} {labels.routesAvailable}
                </span>
              )}

              {showRoutes &&
                useSharedTrackLayer &&
                sharedTrackGeometry.data && (
                  <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-app-text">
                    {sharedTrackGeometry.data.features.length}{" "}
                    {labels.sharedTracksAvailable}
                  </span>
                )}

              {routeId && <RouteBadgeGroup routeIds={[routeId]} size="sm" />}
            </div>

            <p className="app-helper-text mt-2">{t("map.scheduleNote")}</p>
          </div>
        )}

        {/* Empty Station Results */}
        {stations.data?.data.length === 0 &&
          !stations.isFetching &&
          !stations.isError && (
            <div className="app-info-panel mt-4">
              <p className="font-medium">{t("map.noStations")}</p>

              <p className="mt-1">{t("map.emptyHint")}</p>
            </div>
          )}
      </Card>

      {/* Shared Interactive Subway Map Card */}
      <Card variant="default" padding="sm" className="mt-4 sm:mt-6">
        {/* Map Header */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="app-section-title">{t("map.interactiveMap")}</h2>

          {/* Map Legends */}
          <div className="flex flex-wrap items-center gap-4">
            {showRoutes && (
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="flex flex-col gap-0.5">
                  <span className="h-[3px] w-5 rounded-full bg-[#0062CF]" />

                  <span className="h-[3px] w-5 rounded-full bg-[#D82233]" />

                  <span className="h-[3px] w-5 rounded-full bg-[#009952]" />
                </span>

                <span className="app-helper-text">{labels.routeLegend}</span>
              </div>
            )}

            {showRoutes && useSharedTrackLayer && (
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="flex flex-col overflow-hidden rounded-full"
                >
                  <span className="h-[2.5px] w-5 bg-[#EB6800]" />

                  <span className="h-[2.5px] w-5 bg-[#799534]" />
                </span>

                <span className="app-helper-text">
                  {labels.sharedTrackLegend}
                </span>
              </div>
            )}

            {showStations && (
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-3 w-3 rounded-full border-2 border-nyu bg-white"
                />

                <span className="app-helper-text">
                  {t("map.stationLegend")}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Interactive Subway Map */}
        <div className="relative isolate overflow-hidden rounded-lg border border-app-border">
          <MapContainer
            center={[40.73, -73.96]}
            zoom={12}
            className="z-0 h-[420px] w-full sm:h-[480px] lg:h-[550px]"
          >
            {/* OpenStreetMap Base Layer */}
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Optimized Shared Track Layer */}
            {showRoutes && useSharedTrackLayer && sharedTrackGeometry.data && (
              <SharedTrackLayer
                geometry={sharedTrackGeometry.data}
                visible={showRoutes}
              />
            )}

            {/* Original Route Geometry and Selected Route Highlighting */}
            {showRoutes && useOriginalRouteLayer && subwayGeometry.data && (
              <SubwayRouteLayer
                geometry={subwayGeometry.data}
                selectedRouteId={routeId}
                visible={showRoutes}
                highlightSelected
              />
            )}

            {/* Adaptive Subway Station Layer */}
            <Pane name="subway-stations" style={{ zIndex: 420 }}>
              {showStations &&
                stations.data?.data.map((station) => (
                  <StationMapMarker
                    key={station.id}
                    center={[station.latitude, station.longitude]}
                  >
                    {/* Station Popup Content */}
                    <div className="min-w-0">
                      {/* Station Name */}
                      <h3 className="break-words text-base font-bold text-app-text">
                        {station.name}
                      </h3>

                      {/* Station ID */}
                      <p className="!my-1 text-xs text-app-muted">
                        {t("map.stationId", {
                          id: station.id,
                        })}
                      </p>

                      {/* Shared Subway Line Badges */}
                      <RouteBadgeGroup
                        routeIds={station.routeIds}
                        size="sm"
                        className="mt-3"
                      />

                      {/* Trip Planning Actions */}
                      <div className="mt-4 space-y-2 border-t border-app-border pt-3">
                        {/* Set Starting Station */}
                        <Button
                          variant="primary"
                          size="sm"
                          fullWidth
                          onClick={() => handleSetAsStart(station)}
                        >
                          {t("map.setStart")}
                        </Button>

                        {/* Set Destination Station */}
                        <Button
                          variant="outline"
                          size="sm"
                          fullWidth
                          onClick={() => handleSetAsDestination(station)}
                        >
                          {t("map.setDestination")}
                        </Button>
                      </div>

                      {/* Station Details Link */}
                      <Link
                        to={`/stations/${encodeURIComponent(station.id)}`}
                        className="mt-3 block rounded-sm text-center text-sm font-semibold !text-nyu underline underline-offset-2 hover:!text-nyu-hover focus-visible:outline-2 focus-visible:outline-nyu"
                      >
                        {t("map.viewDetails")}
                      </Link>
                    </div>
                  </StationMapMarker>
                ))}
            </Pane>
          </MapContainer>
        </div>

        {/* Map Usage Information */}
        <div className="mt-3 flex items-start gap-2">
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mt-0.5 shrink-0 text-app-muted"
          >
            <circle cx="12" cy="12" r="10" />

            <path d="M12 11v5" />

            <path d="M12 8h.01" />
          </svg>

          <p className="app-helper-text">{t("map.usage")}</p>
        </div>

        {/* Official Subway Geometry Source */}
        {showRoutes && hasRenderableGeometry && (
          <div className="mt-3 border-t border-app-border pt-3">
            <p className="app-helper-text">{labels.sourceNote}</p>

            {useSharedTrackLayer && (
              <p className="app-helper-text mt-1">{labels.sharedTrackNote}</p>
            )}

            <p className="app-helper-text mt-1">{labels.coverageNote}</p>
          </div>
        )}
      </Card>
    </section>
  );
}
