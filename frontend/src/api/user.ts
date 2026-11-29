export type SupportedLanguage = "en" | "zh";

export interface UserPreferences {
  language: SupportedLanguage;
  notificationsEnabled: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  preferences: UserPreferences;
}

const USER_URL = "/api/me";

// Build headers for authenticated requests.
function getHeaders(token: string): HeadersInit {
  if (!token.trim()) {
    throw new Error("Authentication is required.");
  }

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

// Retrieve the authenticated user's profile.
export async function getUserProfile(
  token: string,
  signal?: AbortSignal,
): Promise<UserProfile> {
  const response = await fetch(USER_URL, {
    method: "GET",
    headers: getHeaders(token),
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to load user profile (${response.status}).`);
  }

  return response.json();
}

// Update the authenticated user's preferences.
export async function updateUserPreferences(
  token: string,
  preferences: Partial<UserPreferences>,
): Promise<UserProfile> {
  const response = await fetch(`${USER_URL}/preferences`, {
    method: "PATCH",
    headers: getHeaders(token),
    body: JSON.stringify(preferences),
  });

  if (!response.ok) {
    throw new Error(`Failed to update preferences (${response.status}).`);
  }

  return response.json();
}
