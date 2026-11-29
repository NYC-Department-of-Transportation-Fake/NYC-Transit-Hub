import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";

import { useFavorites } from "../context/FavoritesContext";
import { useAuth } from "../context/AuthContext";
import { auth } from "../config/firebase";

import { getUserProfile } from "../api/user";
import { fetchAlerts } from "../services/mta";

const STORAGE_PREFIX = "nyc-transit-notification-read-ids";

const EMPTY_READ_IDS: string[] = [];

const readIdsByUser = new Map<string, string[]>();

const listeners = new Set<() => void>();

// Generate an account-specific storage key.
function getStorageKey(uid: string): string {
  return `${STORAGE_PREFIX}:${uid}`;
}

// Read notification IDs for the current account.
function readStoredIds(uid: string): string[] {
  try {
    const stored = localStorage.getItem(getStorageKey(uid));

    const parsed = stored ? JSON.parse(stored) : [];

    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

// Retrieve a stable account-specific snapshot.
function getReadIds(uid: string | null): string[] {
  if (!uid) {
    return EMPTY_READ_IDS;
  }

  if (!readIdsByUser.has(uid)) {
    readIdsByUser.set(uid, readStoredIds(uid));
  }

  return readIdsByUser.get(uid) ?? EMPTY_READ_IDS;
}

// Subscribe to shared notification updates.
function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

// Update notification read state for one account.
function updateReadIds(uid: string, ids: string[]) {
  const uniqueIds = [...new Set(ids)];

  readIdsByUser.set(uid, uniqueIds);

  try {
    localStorage.setItem(getStorageKey(uid), JSON.stringify(uniqueIds));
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
  const { user, idToken, loading: authLoading } = useAuth();

  const {
    favorites,
    loading: favoritesLoading,
    error: favoritesError,
    canFavorite,
  } = useFavorites();

  const uid = user?.uid ?? null;

  const authenticated = Boolean(
    uid &&
    idToken &&
    canFavorite &&
    !authLoading &&
    auth.currentUser?.uid === uid,
  );

  // Reuse the account profile query cache.
  const profileQuery = useQuery({
    queryKey: ["account", "profile", uid],

    queryFn: async ({ signal }) => {
      const currentUser = auth.currentUser;

      if (!currentUser || currentUser.uid !== uid) {
        throw new Error("Authentication is required.");
      }

      const token = await currentUser.getIdToken();

      if (auth.currentUser !== currentUser) {
        throw new Error("Authentication changed.");
      }

      return getUserProfile(token, signal);
    },

    enabled: authenticated,
    staleTime: 60000,
    retry: 1,
  });

  const notificationsEnabled =
    profileQuery.data?.preferences?.notificationsEnabled === true;

  const readIds = useSyncExternalStore(subscribe, () =>
    getReadIds(authenticated ? uid : null),
  );

  // Only subway route favorites are relevant.
  const favoriteRoutes = new Set(
    authenticated
      ? favorites
          .filter((favorite) => favorite.type === "route")
          .map((favorite) => normalizeRoute(favorite.targetId))
      : [],
  );

  const hasFavoriteRoutes = favoriteRoutes.size > 0;

  const shouldFetchAlerts =
    authenticated && notificationsEnabled && hasFavoriteRoutes;

  // Reuse the existing Service Status query cache.
  const alertsQuery = useQuery({
    queryKey: ["mta", "alerts"],

    queryFn: ({ signal }) => fetchAlerts(signal),

    refetchInterval: shouldFetchAlerts ? 60000 : false,

    staleTime: 30000,
    enabled: shouldFetchAlerts,
  });

  // Keep only alerts affecting favorite routes.
  const matchingAlerts = shouldFetchAlerts
    ? (alertsQuery.data?.alerts ?? []).filter((alert) =>
        alert.routes.some((route) => favoriteRoutes.has(normalizeRoute(route))),
      )
    : [];

  // Avoid duplicate notifications.
  const uniqueAlerts = [
    ...new Map(matchingAlerts.map((alert) => [alert.id, alert])).values(),
  ];

  const notifications = uniqueAlerts.map((alert) => ({
    ...alert,
    isRead: readIds.includes(alert.id),
  }));

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;

  // Mark one notification as read.
  function markAsRead(id: string) {
    if (
      !uid ||
      !authenticated ||
      !notificationsEnabled ||
      auth.currentUser?.uid !== uid
    ) {
      return;
    }

    const currentReadIds = getReadIds(uid);

    if (!currentReadIds.includes(id)) {
      updateReadIds(uid, [...currentReadIds, id]);
    }
  }

  // Mark all current notifications as read.
  function markAllAsRead() {
    if (
      !uid ||
      !authenticated ||
      !notificationsEnabled ||
      auth.currentUser?.uid !== uid
    ) {
      return;
    }

    updateReadIds(uid, [
      ...getReadIds(uid),
      ...notifications.map((notification) => notification.id),
    ]);
  }

  // Refresh alerts when notifications are enabled.
  function refresh() {
    if (shouldFetchAlerts && auth.currentUser?.uid === uid) {
      void alertsQuery.refetch();
    }
  }

  return {
    notifications,
    unreadCount,
    notificationsEnabled,
    hasFavoriteRoutes,

    loading:
      authLoading ||
      favoritesLoading ||
      (authenticated && profileQuery.isPending) ||
      (shouldFetchAlerts && alertsQuery.isPending),

    error:
      Boolean(favoritesError) ||
      (authenticated && profileQuery.isError) ||
      (shouldFetchAlerts && alertsQuery.isError),

    refreshing: shouldFetchAlerts && alertsQuery.isFetching,

    markAsRead,
    markAllAsRead,
    refresh,
  };
}
