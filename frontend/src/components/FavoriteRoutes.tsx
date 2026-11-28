
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { fetchRoutes } from "../services/transit";
import { useFavorites } from "../context/FavoritesContext";

import FavoriteButton from "./FavoriteButton";
import { RouteBadgeGroup } from "./ui/RouteBadge";

export default function FavoriteRoutes() {
  const { i18n } = useTranslation();

  const chinese = i18n.language
    .toLowerCase()
    .startsWith("zh");

  const {
    isFavorite,
    toggleFavorite,
    loading,
    error,
    demoMode,
  } = useFavorites();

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
      <h3
        id="favorite-routes-heading"
        className="text-xl font-bold"
      >
        {chinese
          ? "收藏地铁线路"
          : "Favorite Subway Routes"}
      </h3>

      <p className="text-sm text-slate-600">
        {chinese
          ? "点击星标添加或取消收藏线路。"
          : "Click a star to add or remove a favorite subway route."}
      </p>

      {!demoMode && (
        <p className="app-helper-text">
          {chinese
            ? "开发演示中登录后可使用收藏；正式账户收藏尚未启用。"
            : "Sign in during development to try favorites. Account-based favorites are not enabled yet."}
        </p>
      )}

      {demoMode && (
        <p role="status" className="app-helper-text">
          {chinese
            ? "演示模式：收藏仅保存在此浏览器中，不与个人账户绑定。"
            : "Demo mode: favorites are saved in this browser, not to a personal account."}
        </p>
      )}

      {error && (
        <div role="alert" className="app-error-panel">
          {chinese ? "无法完成收藏操作。" : error}
        </div>
      )}

      {routesQuery.isPending && (
        <p role="status">
          {chinese
            ? "正在加载地铁线路..."
            : "Loading subway routes..."}
        </p>
      )}

      {routesQuery.isError && (
        <div role="alert" className="app-error-panel">
          <p>
            {chinese
              ? "无法加载地铁线路。"
              : "Unable to load subway routes."}
          </p>

          <button
            type="button"
            className="app-btn-secondary mt-3"
            onClick={() => void routesQuery.refetch()}
          >
            {chinese ? "重试" : "Try again"}
          </button>
        </div>
      )}

      {routesQuery.isSuccess && routes.length === 0 && (
        <p className="app-helper-text">
          {chinese
            ? "暂无可用线路。"
            : "No subway routes are available."}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {routes.map((route) => (
          <div
            key={route.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3"
          >
            <div className="min-w-0">
              <RouteBadgeGroup
                routeIds={[route.id]}
                size="md"
              />

              <p className="mt-2 break-words text-xs text-slate-600">
                {route.longName}
              </p>
            </div>

            <FavoriteButton
              isFavorite={isFavorite("route", route.id)}
              onToggle={() =>
                void toggleFavorite("route", route.id)
              }
              disabled={loading || !demoMode}
              label={
                !demoMode
                  ? chinese
                    ? "请登录开发演示以使用收藏"
                    : "Sign in to the development demo to use favorites"
                  : isFavorite("route", route.id)
                    ? chinese
                      ? "取消收藏"
                      : "Remove from favorites"
                    : chinese
                      ? "添加收藏"
                      : "Add to favorites"
              }
            />
          </div>
        ))}
      </div>
    </section>
  );
}
