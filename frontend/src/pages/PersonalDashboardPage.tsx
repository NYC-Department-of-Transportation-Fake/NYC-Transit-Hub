
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useFavorites } from "../context/FavoritesContext";
import { useNotifications } from "../hooks/useNotifications";
import { fetchStations } from "../services/transit";

import Card, { CardHeader } from "../components/ui/Card";
import Button from "../components/ui/Button";
import PageHeader from "../components/ui/PageHeader";
import { RouteBadgeGroup } from "../components/ui/RouteBadge";

interface DashboardProps {
  signedIn: boolean | null;
}

export default function PersonalDashboardPage({
  signedIn,
}: DashboardProps) {
  const { t, i18n } = useTranslation();

  if (signedIn === null) {
    return (
      <section className="app-page">
        <PageHeader title={t("dashboard.title")} />
        <Card>
          <p role="status">{t("common.loading")}</p>
        </Card>
      </section>
    );
  }

  if (!signedIn) {
    return (
      <section className="app-page">
        <PageHeader title={t("dashboard.title")} />
        <Card padding="lg">
          <p className="app-helper-text">
            {t("dashboard.signInRequired")}
          </p>
          <Link
            to="/login"
            className="app-btn-primary mt-4 inline-flex"
          >
            {t("auth.signIn")}
          </Link>
        </Card>
      </section>
    );
  }

  return (
    <DashboardContent
      chinese={i18n.language.toLowerCase().startsWith("zh")}
    />
  );
}

function DashboardContent({
  chinese,
}: {
  chinese: boolean;
}) {
  const { t } = useTranslation();

  const {
    favorites,
    loading: favoritesLoading,
    error: favoritesError,
    demoMode,
  } = useFavorites();

  const {
    notifications,
    unreadCount,
    hasFavoriteRoutes,
    loading: notificationsLoading,
    error: notificationsError,
    refreshing,
    markAsRead,
    markAllAsRead,
    refresh,
  } = useNotifications();

  const favoriteRoutes = favorites.filter(
    (favorite) => favorite.type === "route"
  );

  const favoriteStations = favorites.filter(
    (favorite) => favorite.type === "station"
  );

  const stationsQuery = useQuery({
    queryKey: ["transit", "stations", "", ""],
    queryFn: ({ signal }) =>
      fetchStations("", "", signal),
    staleTime: 300000,
    enabled: favoriteStations.length > 0,
  });

  const stations = stationsQuery.data?.data ?? [];

  const quickLinks = [
    { to: "/", label: "nav.map" },
    { to: "/stations", label: "nav.stations" },
    { to: "/journeys", label: "nav.planTrip" },
    { to: "/favorites", label: "nav.favorites" },
    { to: "/status", label: "nav.serviceStatus" },
  ];

  const statistics = [
    {
      label: "dashboard.favoriteRoutes",
      value: favoritesLoading
        ? "…"
        : favoritesError
          ? "—"
          : favoriteRoutes.length,
    },
    {
      label: "dashboard.favoriteStations",
      value: favoritesLoading
        ? "…"
        : favoritesError
          ? "—"
          : favoriteStations.length,
    },
    {
      label: "dashboard.unreadNotifications",
      value: notificationsLoading
        ? "…"
        : notificationsError
          ? "—"
          : unreadCount,
    },
  ];

  return (
    <section className="app-page space-y-6">
      <PageHeader
        title={t("dashboard.title")}
        description={t("dashboard.description")}
      />

      {/* Welcome and account status */}
      <Card padding="lg" className="bg-nyu-light">
        <h2 className="text-2xl font-bold text-nyu">
          {t("dashboard.welcome")}
        </h2>

        <p className="mt-2 text-app-muted">
          {t("dashboard.welcomeDescription")}
        </p>

        <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-app-success">
          <span className="h-2 w-2 rounded-full bg-app-success" />
          {t("auth.signedIn")}
        </div>

        {demoMode && (
          <p className="mt-3 text-xs text-app-muted">
            {t("dashboard.demoNotice")}
          </p>
        )}
      </Card>

      {/* Dashboard statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {statistics.map((statistic) => (
          <Card key={statistic.label} padding="lg">
            <p className="app-helper-text">
              {t(statistic.label)}
            </p>

            <p
              aria-live="polite"
              className="mt-2 text-4xl font-bold text-nyu"
            >
              {statistic.value}
            </p>
          </Card>
        ))}
      </div>

      {favoritesLoading && (
        <p role="status" className="app-helper-text">
          {t("common.loading")}
        </p>
      )}

      {favoritesError && (
        <p role="alert" className="app-error-panel">
          {t("dashboard.favoritesError")}
        </p>
      )}

      {/* Favorite routes and stations */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card padding="lg">
          <CardHeader
            title={t("dashboard.favoriteRoutes")}
          />

          {!favoritesLoading &&
            !favoritesError &&
            favoriteRoutes.length === 0 && (
              <p className="app-helper-text">
                {t("dashboard.noRoutes")}
              </p>
            )}

          <RouteBadgeGroup
            routeIds={favoriteRoutes.map(
              (favorite) => favorite.targetId
            )}
            size="lg"
          />

          <Link
            to="/favorites"
            className="app-btn-secondary mt-4 inline-flex"
          >
            {t("dashboard.manageFavorites")}
          </Link>
        </Card>

        <Card padding="lg">
          <CardHeader
            title={t("dashboard.favoriteStations")}
          />

          {!favoritesLoading &&
            !favoritesError &&
            favoriteStations.length === 0 && (
              <p className="app-helper-text">
                {t("dashboard.noStations")}
              </p>
            )}

          {favoriteStations.length > 0 &&
            stationsQuery.isPending && (
              <p role="status" className="app-helper-text">
                {t("stations.loading")}
              </p>
            )}

          {stationsQuery.isError && (
            <p role="alert" className="app-error-panel">
              {t("stations.error")}
            </p>
          )}

          <div className="space-y-3">
            {favoriteStations.map((favorite) => {
              const station = stations.find(
                (item) => item.id === favorite.targetId
              );

              return (
                <Link
                  key={favorite.favoriteId}
                  to={`/stations/${encodeURIComponent(
                    favorite.targetId
                  )}`}
                  className="block rounded-lg border border-app-border p-3 hover:bg-nyu-light"
                >
                  <p className="font-semibold text-nyu">
                    {station?.name ??
                      t("map.stationId", {
                        id: favorite.targetId,
                      })}
                  </p>

                  {station && (
                    <RouteBadgeGroup
                      routeIds={station.routeIds}
                      size="sm"
                      className="mt-2"
                    />
                  )}

                  <p className="mt-2 text-xs text-app-muted">
                    {t("stations.view")}
                  </p>
                </Link>
              );
            })}
          </div>

          <Link
            to="/stations"
            className="app-btn-secondary mt-4 inline-flex"
          >
            {t("dashboard.browseStations")}
          </Link>
        </Card>
      </div>

      {/* Personalized service alerts */}
      <Card padding="lg">
        <CardHeader
          title={t("dashboard.personalizedAlerts")}
          description={t("notifications.description")}
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                disabled={!hasFavoriteRoutes || refreshing}
                onClick={refresh}
              >
                {refreshing
                  ? t("notifications.refreshing")
                  : t("notifications.refresh")}
              </Button>

              <Button
                variant="secondary"
                size="sm"
                disabled={unreadCount === 0}
                onClick={markAllAsRead}
              >
                {t("notifications.markAllAsRead")}
              </Button>
            </>
          }
        />

        {notificationsLoading && (
          <p role="status" className="app-helper-text">
            {t("notifications.loading")}
          </p>
        )}

        {notificationsError && (
          <p role="alert" className="app-error-panel">
            {t("notifications.error")}
          </p>
        )}

        {!notificationsLoading &&
          !notificationsError &&
          !hasFavoriteRoutes && (
            <p className="app-helper-text">
              {t("notifications.noFavorites")}
            </p>
          )}

        {!notificationsLoading &&
          !notificationsError &&
          hasFavoriteRoutes &&
          notifications.length === 0 && (
            <p className="app-helper-text">
              {t("notifications.empty")}
            </p>
          )}

        {chinese && notifications.length > 0 && (
          <p className="mb-3 text-xs text-app-muted">
            {t("notifications.originalLanguage")}
          </p>
        )}

        <div className="space-y-3">
          {notifications.map((notification) => (
            <article
              key={notification.id}
              className={`rounded-lg border p-4 ${
                notification.isRead
                  ? "border-app-border"
                  : "border-nyu bg-nyu-light"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <RouteBadgeGroup
                  routeIds={notification.routes}
                  size="sm"
                />

                <span className="text-xs font-semibold">
                  {notification.isRead
                    ? t("notifications.read")
                    : t("notifications.unread")}
                </span>
              </div>

              {notification.upcoming && (
                <p className="mt-2 text-xs text-app-muted">
                  {t("serviceStatus.upcoming")}
                </p>
              )}

              <h3 className="mt-3 break-words font-semibold">
                {notification.title}
              </h3>

              {notification.description && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-nyu">
                    {t("notifications.viewDetails")}
                  </summary>

                  <p className="mt-2 whitespace-pre-line break-words">
                    {notification.description}
                  </p>

                  {notification.period && (
                    <p className="mt-2 text-xs text-app-muted">
                      {notification.period}
                    </p>
                  )}
                </details>
              )}

              {!notification.isRead && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={() =>
                    markAsRead(notification.id)
                  }
                >
                  {t("notifications.markAsRead")}
                </Button>
              )}
            </article>
          ))}
        </div>

        <p className="mt-4 text-xs text-app-muted">
          {t("serviceStatus.feedNotice")}
        </p>

        <Link
          to="/status"
          className="app-btn-secondary mt-4 inline-flex"
        >
          {t("dashboard.viewAllAlerts")}
        </Link>
      </Card>

      {/* Quick navigation */}
      <Card padding="lg">
        <CardHeader
          title={t("dashboard.quickNavigation")}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="rounded-lg border border-app-border p-4 font-semibold text-nyu transition-colors hover:bg-nyu-light"
            >
              {t(link.label)} →
            </Link>
          ))}
        </div>
      </Card>
    </section>
  );
}
