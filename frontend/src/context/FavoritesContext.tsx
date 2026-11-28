
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import type { ReactNode } from "react";
import type { Favorite } from "../api/favorites";

import {
  getFavorites,
  addFavorite,
  removeFavorite,
} from "../api/favorites";

export type FavoriteType = "station" | "route";

interface FavoritesContextValue {
  favorites: Favorite[];
  isFavorite: (
    type: FavoriteType,
    targetId: string
  ) => boolean;
  toggleFavorite: (
    type: FavoriteType,
    targetId: string
  ) => Promise<void>;
  loading: boolean;
  error: string | null;
  demoMode: boolean;
}

interface FavoritesProviderProps {
  children: ReactNode;
  idToken?: string | null;
  userId?: string | null;
  demoMode?: boolean;
}

const FavoritesContext =
  createContext<FavoritesContextValue | undefined>(
    undefined
  );

const STORAGE_KEY = "nyc-transit-demo-favorites";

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
        (item.type === "station" ||
          item.type === "route") &&
        item.favoriteId ===
          `${item.type}_${item.targetId}`
    );
  } catch {
    return [];
  }
}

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

function FavoritesStateProvider({
  children,
  idToken,
  userId,
  demoMode = false,
}: FavoritesProviderProps) {
  const [favorites, setFavorites] =
    useState<Favorite[]>(() =>
      demoMode ? readDemoFavorites() : []
    );

  const [loading, setLoading] = useState(
    !demoMode && Boolean(idToken && userId)
  );

  const [error, setError] =
    useState<string | null>(null);

  const busy = useRef(false);

  useEffect(() => {
    if (demoMode || !idToken || !userId) {
      return;
    }

    let active = true;

    getFavorites(idToken)
      .then((data) => {
        if (active) {
          setFavorites(data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError("Failed to load favorites.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [idToken, userId, demoMode]);

  function isFavorite(
    type: FavoriteType,
    targetId: string
  ): boolean {
    return favorites.some(
      (favorite) =>
        favorite.type === type &&
        favorite.targetId === targetId
    );
  }

  async function toggleFavorite(
    type: FavoriteType,
    targetId: string
  ): Promise<void> {
    if (busy.current || loading) return;

    if (
      !targetId.trim() ||
      targetId.includes("/") ||
      targetId.length > 256
    ) {
      setError("Invalid favorite target.");
      return;
    }

    if (!demoMode && (!idToken || !userId)) {
      setError("Please sign in to manage favorites.");
      return;
    }

    busy.current = true;
    setLoading(true);
    setError(null);

    const favoriteId = `${type}_${targetId}`;

    const existing = favorites.find(
      (favorite) =>
        favorite.favoriteId === favoriteId
    );

    try {
      if (demoMode) {
        const updated = existing
          ? favorites.filter(
              (favorite) =>
                favorite.favoriteId !== favoriteId
            )
          : [
              ...favorites,
              { favoriteId, type, targetId },
            ];

        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(updated)
        );

        setFavorites(updated);
      } else if (idToken) {
        if (existing) {
          await removeFavorite(
            idToken,
            favoriteId
          );

          setFavorites((current) =>
            current.filter(
              (favorite) =>
                favorite.favoriteId !== favoriteId
            )
          );
        } else {
          const saved = await addFavorite(
            idToken,
            type,
            targetId
          );

          setFavorites((current) => [
            ...current.filter(
              (favorite) =>
                favorite.favoriteId !==
                saved.favoriteId
            ),
            saved,
          ]);
        }
      }
    } catch {
      setError("Failed to update favorites.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        isFavorite,
        toggleFavorite,
        loading,
        error,
        demoMode,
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
    throw new Error(
      "useFavorites must be used inside FavoritesProvider"
    );
  }

  return context;
}

