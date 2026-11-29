import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useFavorites } from "../context/FavoritesContext";
import { useAuth } from "../context/AuthContext";
import { fetchStations, fetchRoutes } from "../services/transit";

import FavoriteButton from "../components/FavoriteButton";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";
import { RouteBadgeGroup } from "../components/ui/RouteBadge";

// Personal cloud favorites page
export default function FavoritesPage() {
  const { t, i18n } = useTranslation();

  const chinese = i18n.language.toLowerCase().startsWith("zh");

  const { loading: authLoading, user } = useAuth();

  const { favorites, toggleFavorite, isPending, loading, error, canFavorite } =
    useFavorites();

  // Separate saved stations and subway routes.
  const favoriteStations = favorites.filter(
    (favorite) => favorite.type === "station",
  );

  const favoriteRoutes = favorites.filter(
    (favorite) => favorite.type === "route",
  );

  // Fetch station information for saved stations.
  const stationsQuery = useQuery({
    queryKey: ["transit", "stations", "", ""],
    queryFn: ({ signal }) => fetchStations("", "", signal),
    staleTime: 300000,
    enabled: canFavorite && favoriteStations.length > 0,
  });

  // Fetch route information for saved subway routes.
  const routesQuery = useQuery({
    queryKey: ["transit", "routes"],
    queryFn: ({ signal }) => fetchRoutes(signal),
    staleTime: 300000,
    enabled: canFavorite && favoriteRoutes.length > 0,
  });

  const stations = stationsQuery.data?.data ?? [];
  const routes = routesQuery.data?.data ?? [];

  const removeLabel = t("sharedComponents.removeFavorite");

  return (
    <section className="app-page space-y-6">
      {/* Page header */}
      <PageHeader
        title={chinese ? "我的收藏" : "My Favorites"}
        description={
          chinese
            ? "查看和管理您收藏的地铁车站和线路。"
            : "View and manage your saved subway stations and routes."
        }
      />

      {/* Authentication loading state */}
      {authLoading ? (
        <Card variant="default" padding="lg">
          <p role="status" className="py-4 text-center text-app-muted">
            {t("auth.loading")}
          </p>
        </Card>
      ) : !canFavorite ? (
        <Card variant="default" padding="lg">
          {/* Authentication requirement */}
          <div className="flex flex-col items-center py-5 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-nyu-light text-nyu">
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="11" width="16" height="10" rx="2" />

                <path d="M8 11V7a4 4 0 0 1 8 0v4" />

                <circle cx="12" cy="16" r="1" />
              </svg>
            </div>

            <h2 className="app-section-title mt-4">
              {user
                ? chinese
                  ? "无法验证登录状态"
                  : "Authentication unavailable"
                : chinese
                  ? "请先登录"
                  : "Sign in to continue"}
            </h2>

            <p className="app-helper-text mt-2 max-w-sm">
              {user
                ? t("auth.errors.tokenUnavailable")
                : chinese
                  ? "登录您的账号，即可保存常用地铁车站和线路，并在不同设备之间同步收藏。"
                  : "Sign in to save your favorite subway stations and routes and access them across devices."}
            </p>

            <Link to="/login" className="app-btn-primary mt-5 inline-flex">
              {user
                ? chinese
                  ? "查看登录状态"
                  : "View sign-in status"
                : t("auth.signIn")}
            </Link>
          </div>
        </Card>
      ) : (
        <>
          {/* Cloud favorites information */}
          <div
            role="note"
            className="flex items-center gap-3 rounded-xl border border-app-border bg-app-surface p-4 text-sm text-app-muted"
          >
            <svg
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0 text-nyu"
            >
              <path d="M20 16.2A4.5 4.5 0 0 0 18 8a6 6 0 0 0-11.5 2A4 4 0 0 0 7 18h11" />

              <path d="m10 15 3 3 5-5" />
            </svg>

            <span>
              {chinese
                ? "您的收藏将同步至个人云端账号。"
                : "Your favorites are synchronized with your personal cloud account."}
            </span>
          </div>

          {/* Favorites request error */}
          {error && (
            <div role="alert" className="app-error-panel break-words">
              {chinese
                ? "无法完成收藏操作，请检查网络和登录状态后重试。"
                : error}
            </div>
          )}

          {/* Initial favorites loading state */}
          {loading && (
            <Card variant="default" padding="md">
              <div
                role="status"
                className="flex items-center gap-3 text-sm text-app-muted"
              >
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

                <span>
                  {chinese
                    ? "正在同步您的收藏..."
                    : "Synchronizing your favorites..."}
                </span>
              </div>
            </Card>
          )}

          {/* Favorites overview */}
          {(!loading || favorites.length > 0) && (
            <div className="grid grid-cols-2 gap-4">
              <Card variant="default" padding="md">
                <p className="app-helper-text">
                  {chinese ? "收藏车站" : "Saved stations"}
                </p>

                <p className="mt-2 text-3xl font-bold text-nyu tabular-nums">
                  {favoriteStations.length}
                </p>
              </Card>

              <Card variant="default" padding="md">
                <p className="app-helper-text">
                  {chinese ? "收藏线路" : "Saved routes"}
                </p>

                <p className="mt-2 text-3xl font-bold text-nyu tabular-nums">
                  {favoriteRoutes.length}
                </p>
              </Card>
            </div>
          )}

          {/* Favorite stations */}
          <section className="space-y-3">
            <h2 className="app-section-title">
              {chinese ? "收藏车站" : "Favorite Stations"}
            </h2>

            {/* Station details loading state */}
            {favoriteStations.length > 0 && stationsQuery.isPending && (
              <p role="status" className="app-helper-text">
                {chinese
                  ? "正在加载收藏车站的详细信息..."
                  : "Loading saved station details..."}
              </p>
            )}

            {/* Station details request error */}
            {favoriteStations.length > 0 && stationsQuery.isError && (
              <div role="alert" className="app-error-panel">
                <p>
                  {chinese
                    ? "暂时无法加载车站详细信息。您的收藏仍然保留。"
                    : "Unable to load station details. Your saved favorites are still available."}
                </p>

                <button
                  type="button"
                  className="app-btn-secondary mt-3"
                  onClick={() => void stationsQuery.refetch()}
                >
                  {t("common.retry")}
                </button>
              </div>
            )}

            {/* Empty station favorites */}
            {!loading && !error && favoriteStations.length === 0 && (
              <Card variant="default" padding="lg">
                <p className="app-helper-text">
                  {chinese
                    ? "您还没有收藏任何车站。"
                    : "You have not saved any stations yet."}
                </p>

                <Link
                  to="/stations"
                  className="app-btn-secondary mt-4 inline-flex"
                >
                  {chinese ? "浏览车站" : "Browse stations"}
                </Link>
              </Card>
            )}

            {/* Saved station cards */}
            {favoriteStations.map((favorite) => {
              const station = stations.find(
                (item) => item.id === favorite.targetId,
              );

              const pending = isPending("station", favorite.targetId);

              return (
                <Card key={favorite.favoriteId} variant="default" padding="md">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      {/* Station name */}
                      <h3 className="break-words font-bold">
                        {station?.name ??
                          `${
                            chinese ? "车站" : "Station"
                          } ${favorite.targetId}`}
                      </h3>

                      {/* Subway route badges */}
                      {station && (
                        <RouteBadgeGroup
                          routeIds={station.routeIds}
                          size="sm"
                          className="mt-2"
                        />
                      )}

                      {/* Station details link */}
                      <Link
                        to={`/stations/${encodeURIComponent(
                          favorite.targetId,
                        )}`}
                        className="mt-3 inline-block text-sm font-semibold text-nyu underline"
                      >
                        {chinese ? "查看到站信息" : "View arrivals"}
                      </Link>
                    </div>

                    {/* Independent station favorite button */}
                    <FavoriteButton
                      isFavorite={true}
                      pending={pending}
                      disabled={loading || !canFavorite}
                      label={removeLabel}
                      onToggle={() =>
                        void toggleFavorite("station", favorite.targetId)
                      }
                    />
                  </div>
                </Card>
              );
            })}
          </section>

          {/* Favorite subway routes */}
          <section className="space-y-3">
            <h2 className="app-section-title">
              {chinese ? "收藏线路" : "Favorite Routes"}
            </h2>

            {/* Route details loading state */}
            {favoriteRoutes.length > 0 && routesQuery.isPending && (
              <p role="status" className="app-helper-text">
                {chinese
                  ? "正在加载收藏线路的详细信息..."
                  : "Loading saved route details..."}
              </p>
            )}

            {/* Route details request error */}
            {favoriteRoutes.length > 0 && routesQuery.isError && (
              <div role="alert" className="app-error-panel">
                <p>
                  {chinese
                    ? "暂时无法加载线路详细信息。您的收藏仍然保留。"
                    : "Unable to load route details. Your saved favorites are still available."}
                </p>

                <button
                  type="button"
                  className="app-btn-secondary mt-3"
                  onClick={() => void routesQuery.refetch()}
                >
                  {t("common.retry")}
                </button>
              </div>
            )}

            {/* Empty route favorites */}
            {!loading && !error && favoriteRoutes.length === 0 && (
              <Card variant="default" padding="lg">
                <p className="app-helper-text">
                  {chinese
                    ? "您还没有收藏任何线路。"
                    : "You have not saved any subway routes yet."}
                </p>

                <Link
                  to="/status"
                  className="app-btn-secondary mt-4 inline-flex"
                >
                  {chinese ? "浏览线路" : "Browse routes"}
                </Link>
              </Card>
            )}

            {/* Saved subway route cards */}
            {favoriteRoutes.map((favorite) => {
              const route = routes.find(
                (item) => item.id === favorite.targetId,
              );

              const pending = isPending("route", favorite.targetId);

              return (
                <Card key={favorite.favoriteId} variant="default" padding="md">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      {/* Subway route badge */}
                      <RouteBadgeGroup
                        routeIds={[favorite.targetId]}
                        size="md"
                      />

                      {/* Subway route name */}
                      <p className="mt-2 break-words font-semibold">
                        {route?.longName ??
                          (chinese
                            ? `${favorite.targetId} 号线`
                            : `${favorite.targetId} Train`)}
                      </p>
                    </div>

                    {/* Independent route favorite button */}
                    <FavoriteButton
                      isFavorite={true}
                      pending={pending}
                      disabled={loading || !canFavorite}
                      label={removeLabel}
                      onToggle={() =>
                        void toggleFavorite("route", favorite.targetId)
                      }
                    />
                  </div>
                </Card>
              );
            })}
          </section>
        </>
      )}
    </section>
  );
}
