import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { fetchRoutes } from "../services/transit";
import { useFavorites } from "../context/FavoritesContext";

import FavoriteButton from "./FavoriteButton";
import { RouteBadgeGroup } from "./ui/RouteBadge";

// Subway route favorites
export default function FavoriteRoutes() {
  const { t, i18n } = useTranslation();

  const chinese = i18n.language.toLowerCase().startsWith("zh");

  const { isFavorite, isPending, toggleFavorite, loading, error, canFavorite } =
    useFavorites();

  // Fetch available subway routes.
  const routesQuery = useQuery({
    queryKey: ["transit", "routes"],
    queryFn: ({ signal }) => fetchRoutes(signal),
    staleTime: 300000,
    retry: 1,
  });

  const routes = routesQuery.data?.data ?? [];

  return (
    <section
      aria-labelledby="favorite-routes-heading"
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
    >
      {/* Section heading */}
      <h3 id="favorite-routes-heading" className="text-xl font-bold">
        {chinese ? "收藏地铁线路" : "Favorite Subway Routes"}
      </h3>

      <p className="text-sm text-slate-600">
        {chinese
          ? "点击星标添加或取消收藏线路。"
          : "Click a star to add or remove a favorite subway route."}
      </p>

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
        <p role="status" className="app-helper-text">
          {chinese
            ? "您的收藏将同步至个人账号。"
            : "Your favorites are synced to your personal account."}
        </p>
      )}

      {/* Favorites request error */}
      {error && (
        <div role="alert" className="app-error-panel">
          {chinese ? "无法完成收藏操作，请重试。" : error}
        </div>
      )}

      {/* Routes loading state */}
      {routesQuery.isPending && (
        <p role="status">
          {chinese ? "正在加载地铁线路..." : "Loading subway routes..."}
        </p>
      )}

      {/* Routes request error */}
      {routesQuery.isError && (
        <div role="alert" className="app-error-panel">
          <p>
            {chinese ? "无法加载地铁线路。" : "Unable to load subway routes."}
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

      {/* Empty route list */}
      {routesQuery.isSuccess && routes.length === 0 && (
        <p className="app-helper-text">
          {chinese ? "暂无可用线路。" : "No subway routes are available."}
        </p>
      )}

      {/* Subway route cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {routes.map((route) => {
          // Read the individual favorite state.
          const saved = isFavorite("route", route.id);

          // Track synchronization for this route only.
          const pending = isPending("route", route.id);

          return (
            <div
              key={route.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3"
            >
              <div className="min-w-0">
                {/* Subway route badge */}
                <RouteBadgeGroup routeIds={[route.id]} size="md" />

                {/* Subway route name */}
                <p className="mt-2 break-words text-xs text-slate-600">
                  {route.longName}
                </p>
              </div>

              {/* Independent cloud favorite button */}
              <FavoriteButton
                isFavorite={saved}
                pending={pending}
                disabled={loading || !canFavorite}
                onToggle={() => void toggleFavorite("route", route.id)}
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
          );
        })}
      </div>
    </section>
  );
}
