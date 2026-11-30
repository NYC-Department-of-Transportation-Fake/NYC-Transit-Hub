import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";

import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";

import FavoriteButton from "../components/FavoriteButton";
import { useFavorites } from "../context/FavoritesContext";

import { fetchNearbyStations, fetchRoutes, fetchStations } from "../services/transit";

import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";

import { RouteBadgeGroup } from "../components/ui/RouteBadge";

// Station search page
export default function StationsPage() {
  const [params, setParams] = useSearchParams();
  const { t, i18n } = useTranslation();

  const chinese = i18n.language.toLowerCase().startsWith("zh");

  const { isFavorite, isPending, toggleFavorite, loading, error, canFavorite } =
    useFavorites();

  // Read search filters from URL parameters.
  const query = params.get("query") ?? "";
  const routeId = params.get("routeId") ?? "";

  const nearby = useMutation({
    mutationFn: async () => {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error("location"));
        navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error("location")), { timeout: 10000 });
      });
      return fetchNearbyStations(position.coords.latitude, position.coords.longitude);
    },
  });

  // Fetch matching subway stations.
  const stations = useQuery({
    queryKey: ["transit", "stations", query, routeId],

    queryFn: ({ signal }) => fetchStations(query, routeId, signal),

    staleTime: 300000,
    retry: 1,
  });

  // Fetch available subway lines.
  const routes = useQuery({
    queryKey: ["transit", "routes"],

    queryFn: ({ signal }) => fetchRoutes(signal),

    staleTime: 300000,
    retry: 1,
  });

  // Handle station search submission.
  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();

    const name = String(form.get("query") ?? "").trim();

    const line = String(form.get("routeId") ?? "");

    if (name) {
      next.set("query", name);
    }

    if (line) {
      next.set("routeId", line);
    }

    setParams(next);
  };

  // Preserve the selected line if route data is unavailable.
  const selectedRouteUnavailable =
    routeId !== "" && !routes.data?.data.some((route) => route.id === routeId);

  // Preserve search filters when navigating to station details.
  const searchString = params.toString();

  return (
    <section className="app-page">
      {/* Shared page header */}
      <PageHeader
        title={t("stations.title")}
        description={t("stations.description")}
      />

      <Card variant="default" padding="md">
        <Button onClick={() => nearby.mutate()} disabled={nearby.isPending}>{t("stations.nearby")}</Button>
        <div aria-live="polite">
          {nearby.isPending && <p>{t("stations.locating")}</p>}
          {nearby.isError && <p>{t(nearby.error.message === "location" ? "stations.locationError" : "stations.nearbyError")}</p>}
          {nearby.data && <ul className="mt-2 space-y-2">
            {nearby.data.data.map(s => <li key={s.id}>
              <Link className="underline" to={`/stations/${encodeURIComponent(s.id)}`}>{s.name}</Link>
              {" · "}{s.routeIds.join(", ")}{" · "}{t("stations.distanceMeters", { distance: s.distanceMeters })}
            </li>)}
          </ul>}
        </div>
      </Card>

      {/* Authentication requirement */}
      {!canFavorite && (
        <p className="app-helper-text">
          {chinese
            ? "请登录您的账号以使用收藏功能。"
            : "Sign in to your account to use favorites."}
        </p>
      )}

      {/* Cloud favorites availability */}
      {canFavorite && (
        <p className="app-helper-text" role="status">
          {chinese
            ? "您的收藏将同步至个人账号。"
            : "Your favorites are synced to your personal account."}
        </p>
      )}

      {/* Favorites error */}
      {error && (
        <div role="alert" className="app-error-panel">
          {chinese ? "无法完成收藏操作。请检查登录状态后重试。" : error}
        </div>
      )}

      {/* Shared station search card */}
      <Card variant="default" padding="md">
        <form
          key={params.toString()}
          onSubmit={handleSearch}
          aria-label={t("stations.searchLabel")}
          className="flex flex-col gap-4 lg:flex-row lg:items-end"
        >
          {/* Station name search */}
          <div className="min-w-0 flex-1">
            <label htmlFor="station-search" className="app-label">
              {t("stations.name")}
            </label>

            <input
              id="station-search"
              name="query"
              type="search"
              defaultValue={query}
              placeholder={t("stations.placeholder")}
              className="app-input mt-2 block"
            />
          </div>

          {/* Subway line filter */}
          <div className="min-w-0 lg:w-64">
            <label htmlFor="station-line" className="app-label">
              {t("stations.line")}
            </label>

            <select
              id="station-line"
              name="routeId"
              defaultValue={routeId}
              className="app-input mt-2 block"
            >
              <option value="">{t("stations.allLines")}</option>

              {/* Preserve unavailable selected route */}
              {selectedRouteUnavailable && (
                <option value={routeId}>{routeId}</option>
              )}

              {/* Available subway lines */}
              {routes.data?.data.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.id} · {route.longName}
                </option>
              ))}
            </select>
          </div>

          {/* Search actions */}
          <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
            {/* Search button */}
            <Button
              type="submit"
              variant="primary"
              size="md"
              leftIcon={
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />

                  <path d="m21 21-4.35-4.35" />
                </svg>
              }
            >
              {t("stations.search")}
            </Button>

            {/* Clear search link */}
            <Link
              to="/stations"
              onClick={(event) => {
                if (!searchString) {
                  event.currentTarget.closest("form")?.reset();
                }
              }}
              className="app-btn-secondary"
            >
              {t("stations.clear")}
            </Link>
          </div>
        </form>

        {/* Route filter error */}
        {routes.isError && (
          <div role="alert" className="app-error-panel mt-4">
            <p className="font-medium">{t("stations.lineError")}</p>

            <Button
              variant="secondary"
              size="sm"
              loading={routes.isFetching}
              loadingText={t("stations.retrying")}
              onClick={() => void routes.refetch()}
              className="mt-3"
            >
              {t("stations.retryLines")}
            </Button>
          </div>
        )}
      </Card>

      {/* Station loading state */}
      {stations.isPending && (
        <Card className="mt-4 sm:mt-6">
          <div
            role="status"
            className="flex items-center gap-3 text-sm text-app-muted"
          >
            {/* Loading spinner */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5 shrink-0 animate-spin text-nyu motion-reduce:animate-none"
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

            <span>{t("stations.loading")}</span>
          </div>

          {/* Loading skeleton */}
          <div
            aria-hidden="true"
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="animate-pulse rounded-xl border border-app-border p-4 motion-reduce:animate-none"
              >
                <div className="h-5 w-3/4 rounded bg-slate-200" />

                <div className="mt-3 flex gap-2">
                  <div className="h-6 w-6 rounded-full bg-slate-200" />

                  <div className="h-6 w-6 rounded-full bg-slate-200" />

                  <div className="h-6 w-6 rounded-full bg-slate-200" />
                </div>

                <div className="mt-3 h-4 w-1/2 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Station error state */}
      {stations.isError && (
        <div role="alert" className="app-error-panel mt-4 sm:mt-6">
          <p className="font-semibold">{t("stations.error")}</p>

          <p className="mt-2 break-words">
            {chinese ? t("stations.errorDetail") : stations.error.message}
          </p>

          <Button
            variant="secondary"
            size="sm"
            loading={stations.isFetching}
            loadingText={t("stations.retrying")}
            onClick={() => void stations.refetch()}
            className="mt-3"
          >
            {t("stations.retry")}
          </Button>
        </div>
      )}

      {/* Station search results */}
      {stations.data && (
        <section
          aria-labelledby="station-results-heading"
          className="mt-4 min-w-0 sm:mt-6"
        >
          {/* Results header */}
          <Card variant="default" padding="md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="station-results-heading" className="app-section-title">
                {t("stations.results")}
              </h2>

              {/* Matching station count */}
              <span
                role="status"
                className="rounded-full bg-nyu-light px-3 py-1.5 text-sm font-semibold text-nyu"
              >
                {t("stations.count", {
                  count: stations.data.total,
                })}
              </span>
            </div>

            {/* Active search filters */}
            {(query || routeId) && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="app-helper-text">{t("stations.active")}</span>

                {/* Search query */}
                {query && (
                  <span className="max-w-full break-words rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-app-text sm:text-sm">
                    {query}
                  </span>
                )}

                {/* Selected subway line */}
                {routeId && <RouteBadgeGroup routeIds={[routeId]} size="sm" />}
              </div>
            )}

            {/* Station data information */}
            <p className="app-helper-text mt-3">{t("stations.note")}</p>
          </Card>

          {/* Empty search results */}
          {stations.data.total === 0 && (
            <Card variant="outlined" padding="lg" className="mt-4">
              <div className="flex flex-col items-center py-4 text-center">
                {/* Empty search icon */}
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-nyu-light text-nyu">
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    width="26"
                    height="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />

                    <path d="m21 21-4.35-4.35" />
                  </svg>
                </div>

                <h3 className="mt-4 text-lg font-semibold text-app-text">
                  {t("stations.empty")}
                </h3>

                <p className="app-helper-text mt-2 max-w-sm">
                  {t("stations.emptyHint")}
                </p>

                <Link to="/stations" className="app-btn-outline mt-4">
                  {t("stations.clearFilters")}
                </Link>
              </div>
            </Card>
          )}

          {/* Station cards */}
          <ul className="mt-4 grid list-none gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {stations.data.data.map((station) => {
              // Read the individual favorite state.
              const saved = isFavorite("station", station.id);

              // Track synchronization for this station only.
              const pending = isPending("station", station.id);

              return (
                <li key={station.id} className="relative min-w-0">
                  {/* Entire station card is clickable */}
                  <Link
                    to={`/stations/${encodeURIComponent(
                      station.id,
                    )}${searchString ? `?${searchString}` : ""}`}
                    className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nyu"
                  >
                    <Card
                      variant="default"
                      padding="md"
                      className="flex h-full flex-col transition-colors group-hover:border-nyu motion-reduce:transition-none"
                    >
                      {/* Station name */}
                      <h3 className="break-words pr-12 text-base font-bold text-app-text group-hover:text-nyu sm:text-lg">
                        {station.name}
                      </h3>

                      {/* Shared subway route badges */}
                      {station.routeIds.length > 0 ? (
                        <RouteBadgeGroup
                          routeIds={station.routeIds}
                          size="md"
                          className="mt-3"
                        />
                      ) : (
                        <p className="app-helper-text mt-3">
                          {t("stations.noLines")}
                        </p>
                      )}

                      {/* Station ID */}
                      <p className="app-helper-text mt-3 break-words">
                        {t("map.stationId", {
                          id: station.id,
                        })}
                      </p>

                      {/* View arrivals action */}
                      <div className="mt-auto pt-4">
                        <div className="flex items-center justify-between gap-2 border-t border-app-border pt-3">
                          <span className="text-sm font-semibold text-nyu">
                            {t("stations.view")}
                          </span>

                          <svg
                            aria-hidden="true"
                            xmlns="http://www.w3.org/2000/svg"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="shrink-0 text-nyu transition-transform group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:transform-none"
                          >
                            <path d="M5 12h14" />

                            <path d="m12 5 7 7-7 7" />
                          </svg>
                        </div>
                      </div>
                    </Card>
                  </Link>

                  {/* Independent cloud favorite button */}
                  <div className="absolute right-3 top-3 z-10">
                    <FavoriteButton
                      isFavorite={saved}
                      pending={pending}
                      disabled={loading || !canFavorite}
                      onToggle={() =>
                        void toggleFavorite("station", station.id)
                      }
                      label={
                        !canFavorite
                          ? chinese
                            ? "请登录后使用收藏功能"
                            : "Sign in to use favorites"
                          : saved
                            ? t("sharedComponents.removeFavorite")
                            : t("sharedComponents.addFavorite")
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </section>
  );
}
