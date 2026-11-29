import { useState } from "react";
import { Link, NavLink, Route, Routes } from "react-router";
import { useTranslation } from "react-i18next";

import LanguageSwitcher from "./components/LanguageSwitcher";
import NotificationBell from "./components/NotificationBell";

import { FavoritesProvider } from "./context/FavoritesContext";
import { useAuth } from "./context/AuthContext";

import Button from "./components/ui/Button";

import MapPage from "./pages/MapPage";
import ServiceStatusPage from "./pages/ServiceStatusPage";
import StationsPage from "./pages/StationsPage";
import StationDetailPage from "./pages/StationDetailPage";
import JourneysPage from "./pages/JourneysPage";
import FavoritesPage from "./pages/FavoritesPage";
import PersonalDashboardPage from "./pages/PersonalDashboardPage";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import AccountPage from "./pages/AccountPage";

// Available navigation icons
type NavigationIconName =
  | "map"
  | "station"
  | "journey"
  | "status"
  | "favorite"
  | "dashboard";

// Global navigation configuration
const NAV_ITEMS: {
  to: string;
  labelKey: string;
  icon: NavigationIconName;
  end?: boolean;
}[] = [
  {
    to: "/",
    labelKey: "nav.map",
    icon: "map",
    end: true,
  },
  {
    to: "/stations",
    labelKey: "nav.stations",
    icon: "station",
  },
  {
    to: "/journeys",
    labelKey: "nav.planTrip",
    icon: "journey",
  },
  {
    to: "/status",
    labelKey: "nav.serviceStatus",
    icon: "status",
  },
  {
    to: "/favorites",
    labelKey: "nav.favorites",
    icon: "favorite",
  },
  {
    to: "/dashboard",
    labelKey: "nav.dashboard",
    icon: "dashboard",
  },
];

// Shared navigation icons
function NavigationIcon({ name }: { name: NavigationIconName }) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {name === "map" && (
        <>
          <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z" />
          <path d="M9 3v15" />
          <path d="M15 6v15" />
        </>
      )}

      {name === "station" && (
        <>
          <rect x="5" y="3" width="14" height="16" rx="4" />

          <path d="M5 11h14" />
          <circle cx="9" cy="15" r="1" />
          <circle cx="15" cy="15" r="1" />
          <path d="m8 19-2 3" />
          <path d="m16 19 2 3" />
        </>
      )}

      {name === "journey" && (
        <>
          <circle cx="6" cy="18" r="2" />
          <circle cx="18" cy="6" r="2" />
          <path d="M6 16V8a4 4 0 0 1 4-4h4" />
          <path d="M18 8v8a4 4 0 0 1-4 4h-4" />
        </>
      )}

      {name === "status" && <path d="M3 12h4l3-8 4 16 3-8h4" />}

      {name === "favorite" && (
        <path d="m12 2 3.1 6.3 7 .9-5.1 4.9 1.2 6.9-6.2-3.3-6.2 3.3 1.2-6.9-5.1-4.9 7-.9Z" />
      )}

      {name === "dashboard" && (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </>
      )}
    </svg>
  );
}

// Application brand
function AppBrand() {
  const { t } = useTranslation();

  return (
    <Link
      to="/"
      aria-label={t("brand.homeLabel")}
      className="inline-flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nyu focus-visible:ring-offset-2"
    >
      {/* Brand icon */}
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-nyu text-white sm:h-12 sm:w-12">
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="5" y="3" width="14" height="16" rx="4" />

          <path d="M5 11h14" />

          <path d="M12 3v8" />

          <circle cx="9" cy="15" r="1" />

          <circle cx="15" cy="15" r="1" />

          <path d="m8 19-2 3" />

          <path d="m16 19 2 3" />
        </svg>
      </span>

      {/* Brand information */}
      <span className="min-w-0">
        <span className="block text-xl font-bold tracking-tight text-nyu sm:text-2xl">
          {t("brand.title")}
        </span>

        <span className="mt-0.5 block text-xs leading-relaxed text-app-muted sm:text-sm">
          {t("brand.subtitle")}
        </span>
      </span>
    </Link>
  );
}

// Global navigation bar
function NavigationBar() {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t("accessibility.mainNavigation")}
      className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center"
    >
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nyu focus-visible:ring-offset-2 motion-reduce:transition-none sm:px-4 ${
              isActive
                ? "bg-nyu text-white shadow-sm"
                : "text-app-muted hover:bg-nyu-light hover:text-nyu"
            }`
          }
        >
          <NavigationIcon name={item.icon} />

          <span className="min-w-0 leading-snug">{t(item.labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

// Account controls properties
type AccountControlsProps = {
  onSignOut: () => Promise<void>;
  signingOut: boolean;
};

// Firebase authentication and language controls
function AccountControls({ onSignOut, signingOut }: AccountControlsProps) {
  const { t, i18n } = useTranslation();

  const { user, idToken, loading } = useAuth();

  const signedIn = Boolean(user && idToken && !loading);

  const chinese = i18n.language.toLowerCase().startsWith("zh");

  const initials =
    (user?.displayName || user?.email || "U")
      .trim()
      .slice(0, 1)
      .toUpperCase() || "U";

  return (
    <div className="flex flex-wrap items-center gap-2 sm:justify-end sm:gap-3">
      {/* Language switcher */}
      <LanguageSwitcher />

      {/* In-app notifications */}
      {signedIn && <NotificationBell />}

      {/* Authentication loading state */}
      {loading ? (
        <span role="status" className="text-sm text-app-muted">
          {t("auth.loading")}
        </span>
      ) : user ? (
        <div className="flex flex-wrap items-center gap-2">
          {/* Authentication status */}
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-app-success">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-app-success"
            />

            {t("auth.signedIn")}
          </span>

          {/* Personal account link */}
          <NavLink
            to="/account"
            title={user.email ?? undefined}
            aria-label={chinese ? "打开我的账号" : "Open my account"}
            className={({ isActive }) =>
              [
                "inline-flex min-w-0 max-w-56 items-center gap-2",
                "rounded-lg border px-2.5 py-1.5",
                "text-sm font-semibold",
                "transition-colors motion-reduce:transition-none",
                "focus-visible:outline-2",
                "focus-visible:outline-offset-2",
                "focus-visible:outline-nyu",
                isActive
                  ? "border-nyu bg-nyu-light text-nyu"
                  : "border-app-border text-nyu hover:border-nyu hover:bg-nyu-light",
              ].join(" ")
            }
          >
            {/* Account avatar */}
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-nyu text-xs font-bold text-white"
            >
              {initials}
            </span>

            {/* Account display name */}
            <span className="min-w-0 truncate">
              {user.displayName ||
                user.email ||
                (chinese ? "我的账号" : "My Account")}
            </span>

            {/* Account navigation indicator */}
            <svg
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </NavLink>

          {/* Sign-out button */}
          <Button
            variant="secondary"
            size="sm"
            loading={signingOut}
            loadingText={t("auth.signingOut")}
            onClick={() => void onSignOut()}
          >
            {t("auth.signOut")}
          </Button>
        </div>
      ) : (
        <NavLink
          to="/login"
          className={({ isActive }) =>
            isActive ? "app-btn-primary" : "app-btn-outline"
          }
        >
          {t("auth.signIn")}
        </NavLink>
      )}
    </div>
  );
}

// Page not found
function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <section
      aria-labelledby="not-found-title"
      className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-app-border bg-app-surface p-6 text-center shadow-sm sm:p-10"
    >
      <div
        aria-hidden="true"
        className="flex h-16 w-16 items-center justify-center rounded-full bg-nyu-light text-nyu"
      >
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />

          <path d="M12 8v4" />

          <path d="M12 16h.01" />
        </svg>
      </div>

      <p className="mt-5 text-sm font-semibold text-nyu">
        {t("notFound.errorCode")}
      </p>

      <h1
        id="not-found-title"
        className="mt-2 text-2xl font-bold text-app-text sm:text-3xl"
      >
        {t("notFound.title")}
      </h1>

      <p className="mt-3 max-w-md text-sm leading-relaxed text-app-muted sm:text-base">
        {t("notFound.description")}
      </p>

      <Link to="/" className="app-btn-primary mt-6">
        <NavigationIcon name="map" />

        {t("common.backToMap")}
      </Link>
    </section>
  );
}

// Main application
export default function App() {
  const { t } = useTranslation();

  const { user, idToken, loading, signOut, error: firebaseError } = useAuth();

  const signedIn = Boolean(user && idToken && !loading);

  const [signingOut, setSigningOut] = useState(false);

  const [authError, setAuthError] = useState("");

  // End the Firebase authentication session.
  async function handleSignOut(): Promise<void> {
    if (signingOut) {
      return;
    }

    setSigningOut(true);
    setAuthError("");

    try {
      await signOut();
    } catch {
      setAuthError("auth.errors.signOutFailed");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <FavoritesProvider
      idToken={idToken}
      userId={user?.uid ?? null}
      demoMode={false}
    >
      <div className="min-h-screen bg-app-background text-app-text">
        {/* Skip navigation for keyboard users */}
        <a
          href="#main-content"
          className="sr-only z-[2000] rounded-lg bg-nyu px-4 py-3 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:outline-none focus:ring-2 focus:ring-nyu"
        >
          {t("accessibility.skipToContent")}
        </a>

        {/* Global header */}
        <header className="border-b border-app-border bg-app-surface shadow-sm">
          <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6">
            {/* Application brand and account controls */}
            <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <AppBrand />

              <AccountControls
                onSignOut={handleSignOut}
                signingOut={signingOut}
              />
            </div>

            {/* Global navigation */}
            <NavigationBar />

            {/* Authentication action error */}
            {authError && (
              <div role="alert" className="app-error-panel mt-3 break-words">
                {t(authError)}
              </div>
            )}

            {/* Firebase authentication error */}
            {firebaseError && (
              <div role="alert" className="app-error-panel mt-3 break-words">
                {t("auth.errors.tokenUnavailable")}
              </div>
            )}
          </div>
        </header>

        {/* Main application content */}
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full min-w-0 max-w-6xl p-3 focus:outline-none sm:p-6"
        >
          <Routes>
            {/* Subway map */}
            <Route path="/" element={<MapPage />} />

            {/* Station search */}
            <Route path="/stations" element={<StationsPage />} />

            {/* Station details and live arrivals */}
            <Route
              path="/stations/:stationId"
              element={<StationDetailPage />}
            />

            {/* Journey planning */}
            <Route path="/journeys" element={<JourneysPage />} />

            {/* Service status and accessibility */}
            <Route path="/status" element={<ServiceStatusPage />} />

            {/* Personal favorites */}
            <Route path="/favorites" element={<FavoritesPage />} />

            {/* Personal dashboard */}
            <Route
              path="/dashboard"
              element={
                loading ? (
                  <p role="status" className="app-helper-text">
                    {t("auth.loading")}
                  </p>
                ) : (
                  <PersonalDashboardPage signedIn={signedIn} />
                )
              }
            />

            {/* Personal account and preferences */}
            <Route path="/account" element={<AccountPage />} />

            {/* Firebase sign-in */}
            <Route path="/login" element={<LoginPage />} />

            {/* Firebase account registration */}
            <Route path="/register" element={<RegisterPage />} />

            {/* Firebase password reset */}
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Invalid routes */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </div>
    </FavoritesProvider>
  );
}
