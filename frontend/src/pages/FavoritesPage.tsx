
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useFavorites } from "../context/FavoritesContext";
import { fetchStations, fetchRoutes } from "../services/transit";

import FavoriteButton from "../components/FavoriteButton";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";
import { RouteBadgeGroup } from "../components/ui/RouteBadge";

export default function FavoritesPage() {
  const { i18n } = useTranslation();

  const chinese = i18n.language
    .toLowerCase()
    .startsWith("zh");

  const {
    favorites,
    toggleFavorite,
    loading,
    error,
    demoMode,
  } = useFavorites();

  const favoriteStations = favorites.filter(
    (favorite) => favorite.type === "station"
  );

  const favoriteRoutes = favorites.filter(
    (favorite) => favorite.type === "route"
  );

  const stationsQuery = useQuery({
    queryKey: ["transit", "stations", "", ""],
    queryFn: ({ signal }) =>
      fetchStations("", "", signal),
    staleTime: 300000,
    enabled: demoMode && favoriteStations.length > 0,
  });

  const routesQuery = useQuery({
    queryKey: ["transit", "routes"],
    queryFn: ({ signal }) => fetchRoutes(signal),
    staleTime: 300000,
    enabled: demoMode && favoriteRoutes.length > 0,
  });

  const stations = stationsQuery.data?.data ?? [];
  const routes = routesQuery.data?.data ?? [];

  const removeLabel = chinese
    ? "取消收藏"
    : "Remove from favorites";

  return (
    <section className="app-page space-y-6">
      <PageHeader
        title={chinese ? "我的收藏" : "My Favorites"}
        description={
          chinese
            ? "查看和管理您收藏的地铁车站和线路。"
            : "View and manage your saved subway stations and routes."
        }
      />

      {!demoMode ? (
        <Card variant="default" padding="lg">
          <p className="app-helper-text">
            {chinese
              ? "请在开发演示环境中登录以使用收藏功能。"
              : "Sign in during development to try the Favorites feature."}
          </p>

          <Link
            to="/login"
            className="app-btn-primary mt-4 inline-flex"
          >
            {chinese ? "登录" : "Sign in"}
          </Link>
        </Card>
      ) : (
        <>
          <div
            role="note"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          >
            {chinese
              ? "演示模式：收藏仅保存在此浏览器中，不与个人账户绑定。"
              : "Demo mode: favorites are saved in this browser, not to a personal account."}
          </div>

          {error && (
            <div
              role="alert"
              className="app-error-panel"
            >
              {chinese
                ? "无法完成收藏操作。"
                : error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Card variant="default" padding="md">
              <p className="app-helper-text">
                {chinese
                  ? "收藏车站"
                  : "Saved stations"}
              </p>
              <p className="mt-2 text-3xl font-bold text-nyu">
                {favoriteStations.length}
              </p>
            </Card>

            <Card variant="default" padding="md">
              <p className="app-helper-text">
                {chinese
                  ? "收藏线路"
                  : "Saved routes"}
              </p>
              <p className="mt-2 text-3xl font-bold text-nyu">
                {favoriteRoutes.length}
              </p>
            </Card>
          </div>

          {/* Favorite stations */}
          <section className="space-y-3">
            <h2 className="app-section-title">
              {chinese
                ? "收藏车站"
                : "Favorite Stations"}
            </h2>

            {favoriteStations.length === 0 && (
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
                  {chinese
                    ? "浏览车站"
                    : "Browse stations"}
                </Link>
              </Card>
            )}

            {favoriteStations.map((favorite) => {
              const station = stations.find(
                (item) => item.id === favorite.targetId
              );

              return (
                <Card
                  key={favorite.favoriteId}
                  variant="default"
                  padding="md"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="break-words font-bold">
                        {station?.name ??
                          `${chinese ? "车站" : "Station"} ${favorite.targetId}`}
                      </h3>

                      {station && (
                        <RouteBadgeGroup
                          routeIds={station.routeIds}
                          size="sm"
                          className="mt-2"
                        />
                      )}

                      <Link
                        to={`/stations/${encodeURIComponent(
                          favorite.targetId
                        )}`}
                        className="mt-3 inline-block text-sm font-semibold text-nyu underline"
                      >
                        {chinese
                          ? "查看到站信息"
                          : "View arrivals"}
                      </Link>
                    </div>

                    <FavoriteButton
                      isFavorite={true}
                      disabled={loading}
                      label={removeLabel}
                      onToggle={() =>
                        void toggleFavorite(
                          "station",
                          favorite.targetId
                        )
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
              {chinese
                ? "收藏线路"
                : "Favorite Routes"}
            </h2>

            {favoriteRoutes.length === 0 && (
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
                  {chinese
                    ? "浏览线路"
                    : "Browse routes"}
                </Link>
              </Card>
            )}

            {favoriteRoutes.map((favorite) => {
              const route = routes.find(
                (item) => item.id === favorite.targetId
              );

              return (
                <Card
                  key={favorite.favoriteId}
                  variant="default"
                  padding="md"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <RouteBadgeGroup
                        routeIds={[favorite.targetId]}
                        size="md"
                      />

                      <p className="mt-2 font-semibold">
                        {route?.longName ??
                          (chinese
                            ? `${favorite.targetId} 号线`
                            : `${favorite.targetId} Train`)}
                      </p>
                    </div>

                    <FavoriteButton
                      isFavorite={true}
                      disabled={loading}
                      label={removeLabel}
                      onToggle={() =>
                        void toggleFavorite(
                          "route",
                          favorite.targetId
                        )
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
