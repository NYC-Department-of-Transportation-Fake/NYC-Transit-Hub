import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";

import { useAuth } from "../context/AuthContext";

import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";

const MIN_PASSWORD_LENGTH = 8;
const MAX_NAME_LENGTH = 80;

// Map Firebase registration errors to translation keys
function getRegistrationErrorKey(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  switch (code) {
    case "auth/email-already-in-use":
      return "auth.errors.emailAlreadyInUse";

    case "auth/invalid-email":
      return "auth.errors.invalidEmail";

    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "auth.errors.weakPassword";

    case "auth/network-request-failed":
      return "auth.errors.signInUnavailable";

    case "auth/too-many-requests":
      return "auth.errors.tooManyRequests";

    case "auth/operation-not-allowed":
      return "auth.errors.providerDisabled";

    default:
      return "auth.errors.registrationFailed";
  }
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

// Password requirement indicator
function Requirement({
  satisfied,
  label,
}: {
  satisfied: boolean;
  label: string;
}) {
  return (
    <li
      className={`flex items-center gap-2 text-sm ${
        satisfied ? "text-app-success" : "text-app-muted"
      }`}
    >
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="shrink-0"
      >
        <circle cx="12" cy="12" r="9" />

        {satisfied && <path d="m8 12 3 3 5-6" />}
      </svg>

      <span>{label}</span>
    </li>
  );
}

// Firebase registration page
export default function RegisterPage() {
  const { t } = useTranslation();

  const { user, loading, error: authError, register } = useAuth();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  const requestInProgress = useRef(false);

  const validPassword = password.length >= MIN_PASSWORD_LENGTH;

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  // Validate and create a Firebase account
  async function handleRegister(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    if (requestInProgress.current || loading) {
      return;
    }

    setErrorMessage("");

    const normalizedName = displayName.trim();
    const normalizedEmail = email.trim();

    if (!normalizedName || normalizedName.length > MAX_NAME_LENGTH) {
      setErrorMessage("auth.errors.invalidName");
      return;
    }

    if (!normalizedEmail) {
      setErrorMessage("auth.errors.invalidEmail");
      return;
    }

    if (!validPassword) {
      setErrorMessage("auth.errors.weakPassword");
      return;
    }

    if (!passwordsMatch) {
      setErrorMessage("auth.errors.passwordMismatch");
      return;
    }

    requestInProgress.current = true;
    setIsSubmitting(true);

    try {
      await register(normalizedEmail, password, normalizedName);

      setPassword("");
      setConfirmPassword("");
    } catch (error) {
      setErrorMessage(getRegistrationErrorKey(error));
    } finally {
      requestInProgress.current = false;
      setIsSubmitting(false);
    }
  }

  // Authentication initialization state
  if (loading || (user && isSubmitting)) {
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
            <div role="alert" className="app-error-panel">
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

              <h2 className="app-section-title mt-4">{t("auth.signedIn")}</h2>

              {user.displayName && (
                <p className="mt-3 font-semibold text-app-text">
                  {user.displayName}
                </p>
              )}

              {user.email && (
                <p className="mt-1 break-all text-sm text-app-muted">
                  {user.email}
                </p>
              )}

              {errorMessage && (
                <div role="alert" className="app-error-panel mt-4 break-words">
                  {t("auth.errors.profileSetupIncomplete", {
                    defaultValue:
                      "Your account is signed in, but some profile information could not be saved.",
                  })}
                </div>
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

  // Registration form
  return (
    <section className="app-page">
      <div className="mx-auto w-full max-w-md">
        <PageHeader
          title={t("auth.createAccount", {
            defaultValue: "Create your account",
          })}
          description={t("auth.registerDescription", {
            defaultValue:
              "Personalize your daily commute with NYC Transit Hub.",
          })}
        />

        <Card variant="default" padding="lg">
          <form onSubmit={handleRegister} className="space-y-4">
            {/* Full name */}
            <div>
              <label htmlFor="register-name" className="app-label">
                {t("auth.fullName", {
                  defaultValue: "Full name",
                })}
              </label>

              <input
                id="register-name"
                type="text"
                name="name"
                autoComplete="name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                required
                maxLength={MAX_NAME_LENGTH}
                disabled={isSubmitting}
                placeholder={t("auth.namePlaceholder", {
                  defaultValue: "Enter your name",
                })}
                className="app-input mt-2"
              />
            </div>

            {/* Email address */}
            <div>
              <label htmlFor="register-email" className="app-label">
                {t("auth.email")}
              </label>

              <input
                id="register-email"
                type="email"
                name="email"
                autoComplete="email"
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
              <label htmlFor="register-password" className="app-label">
                {t("auth.password")}
              </label>

              <div className="relative mt-2">
                <input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  disabled={isSubmitting}
                  aria-describedby="password-requirements"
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
            </div>

            {/* Confirm password */}
            <div>
              <label htmlFor="register-confirm-password" className="app-label">
                {t("auth.confirmPassword", {
                  defaultValue: "Confirm password",
                })}
              </label>

              <div className="relative mt-2">
                <input
                  id="register-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  disabled={isSubmitting}
                  placeholder={t("auth.confirmPasswordPlaceholder", {
                    defaultValue: "Enter your password again",
                  })}
                  className="app-input pr-12"
                />

                <button
                  type="button"
                  disabled={isSubmitting}
                  aria-label={
                    showConfirmPassword
                      ? t("auth.hidePassword", {
                          defaultValue: "Hide password",
                        })
                      : t("auth.showPassword", {
                          defaultValue: "Show password",
                        })
                  }
                  onClick={() =>
                    setShowConfirmPassword((previous) => !previous)
                  }
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-app-muted hover:text-nyu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nyu"
                >
                  <PasswordIcon visible={showConfirmPassword} />
                </button>
              </div>
            </div>

            {/* Password validation requirements */}
            <ul
              id="password-requirements"
              className="space-y-2 rounded-lg border border-app-border bg-app-background p-3"
            >
              <Requirement
                satisfied={validPassword}
                label={t("auth.passwordMinLength", {
                  count: MIN_PASSWORD_LENGTH,
                  defaultValue: "At least {{count}} characters",
                })}
              />

              <Requirement
                satisfied={passwordsMatch}
                label={t("auth.passwordsMatch", {
                  defaultValue: "Passwords match",
                })}
              />
            </ul>

            {/* Registration error */}
            {errorMessage && (
              <div role="alert" className="app-error-panel break-words">
                {t(errorMessage, {
                  defaultValue: t("auth.errors.registrationFailed", {
                    defaultValue:
                      "Unable to create your account. Please try again.",
                  }),
                })}
              </div>
            )}

            {/* Registration button */}
            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={isSubmitting}
              loadingText={t("auth.creatingAccount", {
                defaultValue: "Creating account...",
              })}
            >
              {t("auth.createAccount", {
                defaultValue: "Create account",
              })}
            </Button>
          </form>

          {/* Existing account link */}
          <div className="mt-6 text-center text-sm">
            <span className="text-app-muted">
              {t("auth.alreadyHaveAccount", {
                defaultValue: "Already have an account?",
              })}
            </span>{" "}
            <Link
              to="/login"
              className="font-semibold text-nyu hover:underline"
            >
              {t("auth.signIn")}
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
