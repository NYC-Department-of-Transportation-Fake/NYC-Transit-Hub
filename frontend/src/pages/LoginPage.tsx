import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";

import { useAuth } from "../context/AuthContext";

import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";

// Authentication request types
type SubmitMethod = "email" | "google" | null;

// Extract a Firebase authentication error code.
function getAuthErrorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "";
}

// Identify canceled Google authentication requests.
function isPopupCancellation(error: unknown): boolean {
  const code = getAuthErrorCode(error);

  return (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request"
  );
}

// Map Firebase authentication errors to translation keys.
function getAuthErrorKey(error: unknown): string {
  const code = getAuthErrorCode(error);

  switch (code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-email":
      return "auth.errors.invalidCredentials";

    case "auth/network-request-failed":
      return "auth.errors.signInUnavailable";

    case "auth/too-many-requests":
      return "auth.errors.tooManyRequests";

    case "auth/user-disabled":
      return "auth.errors.userDisabled";

    case "auth/popup-blocked":
      return "auth.errors.popupBlocked";

    case "auth/unauthorized-domain":
      return "auth.errors.unauthorizedDomain";

    case "auth/account-exists-with-different-credential":
      return "auth.errors.accountExists";

    case "auth/operation-not-allowed":
      return "auth.errors.providerDisabled";

    default:
      return "auth.errors.signInFailed";
  }
}

// Google brand icon
function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />

      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.78 7.18l7.73 6C44.4 38.03 46.98 31.87 46.98 24.55z"
      />

      <path
        fill="#FBBC05"
        d="M10.53 28.59C10.05 27.14 9.77 25.6 9.77 24s.28-3.14.76-4.59l-7.98-6.19A23.8 23.8 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19z"
      />

      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

// Password visibility icon
function PasswordIcon({ visible }: { visible: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {visible ? (
        <>
          <path d="M3 3l18 18" />

          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />

          <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-3.1 3.8" />

          <path d="M6.2 6.2C3.5 8 2 12 2 12s4 7 10 7a10 10 0 0 0 4.2-.9" />
        </>
      ) : (
        <>
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />

          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

// Firebase login page
export default function LoginPage() {
  const { t, i18n } = useTranslation();

  const chinese = i18n.language.toLowerCase().startsWith("zh");

  const {
    user,
    loading,
    error: authError,
    signIn,
    signInWithGoogle,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [submitMethod, setSubmitMethod] = useState<SubmitMethod>(null);

  const [errorMessage, setErrorMessage] = useState("");

  const requestInProgress = useRef(false);

  const isSubmitting = submitMethod !== null;

  // Handle email and password authentication.
  async function handleEmailSignIn(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    if (requestInProgress.current || loading) {
      return;
    }

    if (!email.trim() || !password) {
      setErrorMessage("auth.errors.invalidCredentials");
      return;
    }

    requestInProgress.current = true;

    setSubmitMethod("email");
    setErrorMessage("");

    try {
      await signIn(email.trim(), password);

      setPassword("");
    } catch (error) {
      setErrorMessage(getAuthErrorKey(error));
    } finally {
      requestInProgress.current = false;

      setSubmitMethod(null);
    }
  }

  // Handle Google authentication.
  async function handleGoogleSignIn(): Promise<void> {
    if (requestInProgress.current || loading) {
      return;
    }

    requestInProgress.current = true;

    setSubmitMethod("google");
    setErrorMessage("");

    try {
      await signInWithGoogle();

      setPassword("");
    } catch (error) {
      // Closing a popup is not a sign-in failure.
      if (isPopupCancellation(error)) {
        setErrorMessage("");
        return;
      }

      setErrorMessage(getAuthErrorKey(error));
    } finally {
      requestInProgress.current = false;

      setSubmitMethod(null);
    }
  }

  // Reset the login page after the popup has been closed.
  function handleResetGoogleSignIn(): void {
    window.location.reload();
  }

  // Authentication initialization state
  if (loading) {
    return (
      <section className="app-page">
        <div className="mx-auto w-full max-w-md">
          <Card variant="default" padding="lg">
            <p role="status" className="py-8 text-center text-app-muted">
              {t("auth.loading", {
                defaultValue: "Checking session...",
              })}
            </p>
          </Card>
        </div>
      </section>
    );
  }

  // Authentication token failure state
  if (user && authError) {
    return (
      <section className="app-page">
        <div className="mx-auto w-full max-w-md">
          <Card variant="default" padding="lg">
            <div role="alert" className="app-error-panel break-words">
              {t("auth.errors.tokenUnavailable", {
                defaultValue:
                  "Your authentication session could not be verified. Please sign out and try again.",
              })}
            </div>

            <Link to="/" className="app-btn-outline mt-4 w-full">
              {t("common.backToMap")}
            </Link>
          </Card>
        </div>
      </section>
    );
  }

  // Authenticated user state
  if (user) {
    return (
      <section className="app-page">
        <div className="mx-auto w-full max-w-md">
          <PageHeader
            title={t("auth.successTitle")}
            description={t("auth.successDescription")}
          />

          <Card variant="default" padding="lg">
            <div className="flex flex-col items-center py-4 text-center">
              <div
                aria-hidden="true"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-app-success"
              >
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
              </div>

              <h2 className="app-section-title mt-4">
                {t("auth.successTitle")}
              </h2>

              {user.displayName && (
                <p className="mt-2 text-base font-semibold text-app-text">
                  {user.displayName}
                </p>
              )}

              {user.email && (
                <p className="mt-1 break-all text-sm text-app-muted">
                  {user.email}
                </p>
              )}

              <Link to="/" className="app-btn-primary mt-6 w-full">
                {t("common.backToMap")}
              </Link>

              <Link to="/favorites" className="app-btn-outline mt-3 w-full">
                {t("nav.favorites")}
              </Link>
            </div>
          </Card>
        </div>
      </section>
    );
  }

  // Sign-in form
  return (
    <section className="app-page">
      <div className="mx-auto w-full max-w-md">
        <PageHeader
          title={t("auth.welcomeBack", {
            defaultValue: "Welcome back",
          })}
          description={t("auth.description")}
        />

        <Card variant="default" padding="lg">
          <form onSubmit={handleEmailSignIn} className="space-y-4">
            {/* Email address */}
            <div>
              <label htmlFor="login-email" className="app-label">
                {t("auth.email")}
              </label>

              <input
                id="login-email"
                type="email"
                name="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={isSubmitting}
                placeholder={t("auth.emailPlaceholder")}
                className="app-input mt-2"
              />
            </div>

            {/* Password */}
            <div>
              <label htmlFor="login-password" className="app-label">
                {t("auth.password")}
              </label>

              <div className="relative mt-2">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={isSubmitting}
                  placeholder={t("auth.passwordPlaceholder")}
                  className="app-input pr-12"
                />

                <button
                  type="button"
                  disabled={isSubmitting}
                  aria-label={
                    showPassword
                      ? t("auth.hidePassword", {
                          defaultValue: "Hide password",
                        })
                      : t("auth.showPassword", {
                          defaultValue: "Show password",
                        })
                  }
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-app-muted hover:text-nyu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nyu"
                >
                  <PasswordIcon visible={showPassword} />
                </button>
              </div>

              <div className="mt-2 text-right">
                <Link
                  to="/forgot-password"
                  className="text-sm font-medium text-nyu hover:underline"
                >
                  {t("auth.forgotPassword", {
                    defaultValue: "Forgot password?",
                  })}
                </Link>
              </div>
            </div>

            {/* Authentication error */}
            {errorMessage && (
              <div role="alert" className="app-error-panel break-words">
                {t(errorMessage, {
                  defaultValue: t("auth.errors.signInFailed"),
                })}
              </div>
            )}

            {/* Email sign-in */}
            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              disabled={isSubmitting}
              loading={submitMethod === "email"}
              loadingText={t("auth.signingIn")}
            >
              {t("auth.signIn")}
            </Button>
          </form>

          {/* Authentication method divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-app-border" />

            <span className="text-sm text-app-muted">
              {t("auth.or", {
                defaultValue: "or",
              })}
            </span>

            <div className="h-px flex-1 bg-app-border" />
          </div>

          {/* Google sign-in */}
          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            disabled={isSubmitting}
            loading={false}
            leftIcon={<GoogleIcon />}
            onClick={() => void handleGoogleSignIn()}
          >
            {submitMethod === "google"
              ? chinese
                ? "正在等待 Google 登录"
                : "Waiting for Google..."
              : t("auth.continueWithGoogle", {
                  defaultValue: "Continue with Google",
                })}
          </Button>

          {/* Google authentication recovery */}
          {submitMethod === "google" && (
            <div
              role="status"
              className="mt-3 rounded-lg border border-app-border bg-app-background p-3 text-center"
            >
              <p className="text-xs leading-relaxed text-app-muted">
                {chinese
                  ? "请在 Google 弹窗中完成登录。如果您已关闭弹窗，可以重置登录页面。"
                  : "Complete sign-in in the Google window. If you have closed it, you can reset this page."}
              </p>

              <button
                type="button"
                onClick={handleResetGoogleSignIn}
                className="mt-2 text-sm font-semibold text-nyu underline-offset-2 hover:underline"
              >
                {chinese ? "重置登录" : "Reset sign-in"}
              </button>
            </div>
          )}

          {/* Registration link */}
          <div className="mt-6 text-center text-sm">
            <span className="text-app-muted">
              {t("auth.noAccount", {
                defaultValue: "Don't have an account?",
              })}
            </span>{" "}
            <Link
              to="/register"
              className="font-semibold text-nyu hover:underline"
            >
              {t("auth.createAccount", {
                defaultValue: "Create an account",
              })}
            </Link>
          </div>
        </Card>

        {/* Return to map */}
        <div className="mt-5 text-center">
          <Link
            to="/"
            className="text-sm font-medium text-nyu underline underline-offset-2 hover:text-nyu-hover"
          >
            {t("common.backToMap")}
          </Link>
        </div>
      </div>
    </section>
  );
}
