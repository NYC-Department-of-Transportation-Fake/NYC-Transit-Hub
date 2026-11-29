
import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFavorites } from "../context/FavoritesContext";
import { fetchAlerts } from "../services/mta";

const STORAGE_KEY = "nyc-transit-notification-read-ids";

// Read previously dismissed notification IDs.
function readStoredIds(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : [];

    return Array.isArray(parsed)
      ? parsed.filter(
          (id): id is string => typeof id === "string"
        )
      : [];
  } catch {
    return [];
  }
}

// Shared notification read state.
// Both the dashboard and notification bell subscribe
// to the same state.
let sharedReadIds = readStoredIds();

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return sharedReadIds;
}

function updateReadIds(ids: string[]) {
  sharedReadIds = [...new Set(ids)];

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(sharedReadIds)
    );
  } catch {
    // Notifications remain usable if storage fails.
  }

  listeners.forEach((listener) => listener());
}

// Normalize route IDs before comparing them.
function normalizeRoute(route: string): string {
  return route.trim().toUpperCase();
}

export function useNotifications() {
  const {
    favorites,
    loading: favoritesLoading,
    error: favoritesError,
  } = useFavorites();

  const readIds = useSyncExternalStore(
    subscribe,
    getSnapshot
  );

  // Only subway route favorites are relevant.
  const favoriteRoutes = new Set(
    favorites
      .filter((favorite) => favorite.type === "route")
      .map((favorite) =>
        normalizeRoute(favorite.targetId)
      )
  );

  // Reuse the existing Service Status query cache.
  const alertsQuery = useQuery({
    queryKey: ["mta", "alerts"],
    queryFn: ({ signal }) => fetchAlerts(signal),
    refetchInterval: 60000,
    staleTime: 30000,
    enabled: favoriteRoutes.size > 0,
  });

  // Keep only alerts affecting favorite routes.
  const matchingAlerts = (
    alertsQuery.data?.alerts ?? []
  ).filter((alert) =>
    alert.routes.some((route) =>
      favoriteRoutes.has(normalizeRoute(route))
    )
  );

  // Avoid duplicate notifications.
  const uniqueAlerts = [
    ...new Map(
      matchingAlerts.map((alert) => [alert.id, alert])
    ).values(),
  ];

  const notifications = uniqueAlerts.map((alert) => ({
    ...alert,
    isRead: readIds.includes(alert.id),
  }));

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  function markAsRead(id: string) {
    if (!sharedReadIds.includes(id)) {
      updateReadIds([...sharedReadIds, id]);
    }
  }

  function markAllAsRead() {
    updateReadIds([
      ...sharedReadIds,
      ...notifications.map(
        (notification) => notification.id
      ),
    ]);
  }

  function refresh() {
    if (favoriteRoutes.size > 0) {
      void alertsQuery.refetch();
    }
  }

  return {
    notifications,
    unreadCount,
    hasFavoriteRoutes: favoriteRoutes.size > 0,
    loading:
      favoritesLoading ||
      (favoriteRoutes.size > 0 &&
        alertsQuery.isPending),
    error:
      Boolean(favoritesError) ||
      (favoriteRoutes.size > 0 &&
        alertsQuery.isError),
    refreshing: alertsQuery.isFetching,
    markAsRead,
    markAllAsRead,
    refresh,
  };
}
