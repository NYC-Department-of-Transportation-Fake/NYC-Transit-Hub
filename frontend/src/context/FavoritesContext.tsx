import { createContext, useContext, useEffect, useRef, useState } from "react";

import type { ReactNode } from "react";
import type { Favorite } from "../api/favorites";

import { getFavorites, addFavorite, removeFavorite } from "../api/favorites";

import { useAuth } from "./AuthContext";
import { auth } from "../config/firebase";

export type FavoriteType = "station" | "route";

interface FavoritesContextValue {
  favorites: Favorite[];

  isFavorite: (type: FavoriteType, targetId: string) => boolean;

  isPending: (type: FavoriteType, targetId: string) => boolean;

  toggleFavorite: (type: FavoriteType, targetId: string) => Promise<void>;

  loading: boolean;
  error: string | null;
  demoMode: boolean;
  canFavorite: boolean;
}

interface FavoritesProviderProps {
  children: ReactNode;
  idToken?: string | null;
  userId?: string | null;
  demoMode?: boolean;
}

const FavoritesContext = createContext<FavoritesContextValue | undefined>(
  undefined,
);

const STORAGE_KEY = "nyc-transit-demo-favorites";

// Read local development favorites.
function readDemoFavorites(): Favorite[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) return [];

    const parsed = JSON.parse(stored);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is Favorite =>
        item &&
        typeof item.favoriteId === "string" &&
        typeof item.targetId === "string" &&
        (item.type === "station" || item.type === "route") &&
        item.favoriteId === `${item.type}_${item.targetId}`,
    );
  } catch {
    return [];
  }
}

// Isolate favorites between different accounts.
export function FavoritesProvider({
  children,
  idToken = null,
  userId = null,
  demoMode = false,
}: FavoritesProviderProps) {
  const storageScope = demoMode
    ? "demo"
    : userId && idToken
      ? `firebase:${userId}`
      : "signed-out";

  return (
    <FavoritesStateProvider
      key={storageScope}
      idToken={idToken}
      userId={userId}
      demoMode={demoMode}
    >
      {children}
    </FavoritesStateProvider>
  );
}

// Manage favorites for the current account.
function FavoritesStateProvider({
  children,
  idToken,
  userId,
  demoMode = false,
}: FavoritesProviderProps) {
  const { user } = useAuth();

  const canFavorite =
    demoMode || Boolean(idToken && userId && user?.uid === userId);

  const [favorites, setFavorites] = useState<Favorite[]>(() =>
    demoMode ? readDemoFavorites() : [],
  );

  const [loading, setLoading] = useState(!demoMode && canFavorite);

  const [error, setError] = useState<string | null>(null);

  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());

  const favoritesRef = useRef(favorites);

  const pendingRef = useRef<Set<string>>(new Set());

  const mountedRef = useRef(true);

  // Track the provider lifecycle.
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Update both the current state and its reference.
  function updateFavorites(updater: (current: Favorite[]) => Favorite[]) {
    const next = updater(favoritesRef.current);

    favoritesRef.current = next;

    if (mountedRef.current) {
      setFavorites(next);
    }
  }

  // Load cloud favorites for the current account.
  useEffect(() => {
    if (demoMode || !canFavorite || !userId) {
      return;
    }

    let active = true;

    async function loadFavorites() {
      setLoading(true);

      try {
        const currentUser = auth.currentUser;

        if (!currentUser || currentUser.uid !== userId) {
          throw new Error("Authentication is required.");
        }

        const token = await currentUser.getIdToken();

        if (!active || auth.currentUser !== currentUser) {
          return;
        }

        const data = await getFavorites(token);

        if (active && auth.currentUser === currentUser) {
          favoritesRef.current = data;
          setFavorites(data);
          setError(null);
        }
      } catch {
        if (active) {
          setError("Failed to load favorites.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadFavorites();

    return () => {
      active = false;
    };
  }, [userId, demoMode, canFavorite]);

  // Check whether a station or route is saved.
  function isFavorite(type: FavoriteType, targetId: string): boolean {
    return favorites.some(
      (favorite) => favorite.type === type && favorite.targetId === targetId,
    );
  }

  // Check whether a specific favorite is being updated.
  function isPending(type: FavoriteType, targetId: string): boolean {
    return pendingIds.has(`${type}_${targetId}`);
  }

  // Add or remove a favorite using optimistic updates.
  async function toggleFavorite(
    type: FavoriteType,
    targetId: string,
  ): Promise<void> {
    if (loading) return;

    if (!canFavorite) {
      setError("Please sign in to manage favorites.");
      return;
    }

    if (!targetId.trim() || targetId.includes("/") || targetId.length > 256) {
      setError("Invalid favorite target.");
      return;
    }

    const favoriteId = `${type}_${targetId}`;

    // Prevent duplicate requests for the same favorite.
    if (pendingRef.current.has(favoriteId)) {
      return;
    }

    const currentUser = auth.currentUser;

    if (!demoMode && (!currentUser || currentUser.uid !== userId)) {
      setError("Authentication is required.");
      return;
    }

    const existing = favoritesRef.current.find(
      (favorite) => favorite.favoriteId === favoriteId,
    );

    const optimisticFavorite: Favorite = {
      favoriteId,
      type,
      targetId,
    };

    pendingRef.current.add(favoriteId);

    setPendingIds(new Set(pendingRef.current));

    setError(null);

    // Update the UI immediately.
    updateFavorites((current) =>
      existing
        ? current.filter((favorite) => favorite.favoriteId !== favoriteId)
        : [...current, optimisticFavorite],
    );

    try {
      // Preserve local development demo support.
      if (demoMode) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(favoritesRef.current));

        return;
      }

      if (!currentUser) {
        throw new Error("Authentication is required.");
      }

      // Retrieve a valid token before sending the request.
      const token = await currentUser.getIdToken();

      if (!mountedRef.current || auth.currentUser !== currentUser) {
        throw new Error("Authentication state changed.");
      }

      if (existing) {
        await removeFavorite(token, favoriteId);
      } else {
        const saved = await addFavorite(token, type, targetId);

        // Replace optimistic data with the server response.
        if (mountedRef.current && auth.currentUser === currentUser) {
          updateFavorites((current) => [
            ...current.filter(
              (favorite) =>
                favorite.favoriteId !== favoriteId &&
                favorite.favoriteId !== saved.favoriteId,
            ),
            saved,
          ]);
        }
      }
    } catch {
      // Roll back only the failed favorite.
      if (
        mountedRef.current &&
        (demoMode || auth.currentUser === currentUser)
      ) {
        updateFavorites((current) => {
          const remaining = current.filter(
            (favorite) => favorite.favoriteId !== favoriteId,
          );

          return existing ? [...remaining, existing] : remaining;
        });

        setError("Failed to update favorites. Please try again.");
      }
    } finally {
      // Release only the completed favorite operation.
      pendingRef.current.delete(favoriteId);

      if (mountedRef.current) {
        setPendingIds(new Set(pendingRef.current));
      }
    }
  }

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        isFavorite,
        isPending,
        toggleFavorite,
        loading,
        error,
        demoMode,
        canFavorite,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFavorites() {
  const context = useContext(FavoritesContext);

  if (!context) {
    throw new Error("useFavorites must be used inside FavoritesProvider");
  }

  return context;
}
