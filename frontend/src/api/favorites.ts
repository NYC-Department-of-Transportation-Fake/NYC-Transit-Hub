
export interface Favorite {
  favoriteId: string;
  type: string;
  targetId: string;
}

const FAVORITES_URL = "/api/me/favorites";

function getHeaders(idToken: string): HeadersInit {
  if (!idToken.trim()) {
    throw new Error("Firebase authentication is required.");
  }

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${idToken}`,
  };
}

// Get all favorites for the current user
export async function getFavorites(
  idToken: string
): Promise<Favorite[]> {
  const response = await fetch(FAVORITES_URL, {
    method: "GET",
    headers: getHeaders(idToken),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `Failed to load favorites (${response.status})`
    );
  }

  return response.json();
}

// Add a favorite station or subway route
export async function addFavorite(
  idToken: string,
  type: string,
  targetId: string
): Promise<Favorite> {
  const response = await fetch(FAVORITES_URL, {
    method: "POST",
    headers: getHeaders(idToken),
    body: JSON.stringify({
      type,
      targetId,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Failed to add favorite (${response.status})`
    );
  }

  return response.json();
}

// Remove an existing favorite
export async function removeFavorite(
  idToken: string,
  favoriteId: string
): Promise<void> {
  const response = await fetch(
    `${FAVORITES_URL}/${encodeURIComponent(favoriteId)}`,
    {
      method: "DELETE",
      headers: getHeaders(idToken),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Failed to remove favorite (${response.status})`
    );
  }
}
