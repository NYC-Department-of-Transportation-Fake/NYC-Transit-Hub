import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";

import { useAuth } from "../context/AuthContext";

import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";

// Map Firebase password reset errors to translation keys
function getResetErrorKey(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  switch (code) {
    case "auth/invalid-email":
      return "auth.errors.invalidEmail";

    case "auth/network-request-failed":
      return "auth.errors.signInUnavailable";

    case "auth/too-many-requests":
      return "auth.errors.tooManyRequests";

    case "auth/operation-not-allowed":
      return "auth.errors.providerDisabled";

    default:
      return "auth.errors.passwordResetFailed";
  }
}

// Password reset confirmation icon
function MailCheckIcon() {
  return (
    <svg
      aria-hidden="true"
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m2 6 10 7L22 6" />
      <path d="m14 16 2 2 4-4" />
    </svg>
  );
}

// Firebase password reset page
export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [submitted, setSubmitted] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  const requestInProgress = useRef(false);

  // Send a password reset email
  async function handlePasswordReset(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    if (requestInProgress.current) {
      return;
    }

    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      setErrorMessage("auth.errors.invalidEmail");
      return;
    }

    requestInProgress.current = true;
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      await resetPassword(normalizedEmail);

      setSubmittedEmail(normalizedEmail);
      setSubmitted(true);
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "";

      // Avoid revealing whether an account exists.
      if (code === "auth/user-not-found") {
        setSubmittedEmail(normalizedEmail);
        setSubmitted(true);
      } else {
        setErrorMessage(getResetErrorKey(error));
      }
    } finally {
      requestInProgress.current = false;
      setIsSubmitting(false);
    }
  }

  // Return to the password reset form
  function handleResetForm() {
    setEmail("");
    setSubmittedEmail("");
    setSubmitted(false);
    setErrorMessage("");
  }

  // Password reset confirmation
  if (submitted) {
    return (
      <section className="app-page">
        <div className="mx-auto w-full max-w-md">
          <PageHeader
            title={t("auth.checkEmail", {
              defaultValue: "Check your email",
            })}
            description={t("auth.resetEmailDescription", {
              defaultValue:
                "Follow the instructions in your email to reset your password.",
            })}
          />

          <Card variant="default" padding="lg">
            <div
              role="status"
              className="flex flex-col items-center py-4 text-center"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-app-success">
                <MailCheckIcon />
              </div>

              <h2 className="app-section-title mt-4">
                {t("auth.checkEmail", {
                  defaultValue: "Check your email",
                })}
              </h2>

              <p className="app-helper-text mt-3">
                {t("auth.resetEmailSent", {
                  defaultValue:
                    "If an account exists for this email address, you will receive a password reset link.",
                })}
              </p>

              <p className="mt-3 break-all text-sm font-semibold text-app-text">
                {submittedEmail}
              </p>

              <p className="mt-3 text-sm text-app-muted">
                {t("auth.checkSpamFolder", {
                  defaultValue: "Please check your inbox and spam folder.",
                })}
              </p>

              <Link to="/login" className="app-btn-primary mt-6 w-full">
                {t("auth.backToSignIn", {
                  defaultValue: "Back to Sign In",
                })}
              </Link>

              <button
                type="button"
                onClick={handleResetForm}
                className="mt-4 rounded text-sm font-medium text-nyu hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nyu"
              >
                {t("auth.useAnotherEmail", {
                  defaultValue: "Use another email address",
                })}
              </button>
            </div>
          </Card>
        </div>
      </section>
    );
  }

  // Password reset request form
  return (
    <section className="app-page">
      <div className="mx-auto w-full max-w-md">
        <PageHeader
          title={t("auth.resetPassword", {
            defaultValue: "Reset your password",
          })}
          description={t("auth.resetPasswordDescription", {
            defaultValue:
              "Enter your email address to receive a password reset link.",
          })}
        />

        <Card variant="default" padding="lg">
          <form onSubmit={handlePasswordReset} className="space-y-4">
            {/* Email address */}
            <div>
              <label htmlFor="reset-email" className="app-label">
                {t("auth.email")}
              </label>

              <input
                id="reset-email"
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

            {/* Password reset error */}
            {errorMessage && (
              <div role="alert" className="app-error-panel break-words">
                {t(errorMessage, {
                  defaultValue: t("auth.errors.passwordResetFailed", {
                    defaultValue:
                      "Unable to send a password reset email. Please try again.",
                  }),
                })}
              </div>
            )}

            {/* Send reset link */}
            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={isSubmitting}
              loadingText={t("auth.sendingResetLink", {
                defaultValue: "Sending reset link...",
              })}
            >
              {t("auth.sendResetLink", {
                defaultValue: "Send reset link",
              })}
            </Button>
          </form>

          {/* Return to sign-in */}
          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="text-sm font-medium text-nyu hover:underline"
            >
              {t("auth.backToSignIn", {
                defaultValue: "Back to Sign In",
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
