import { useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useAuth } from "../context/AuthContext";
import { auth } from "../config/firebase";

import { getUserProfile, updateUserPreferences } from "../api/user";

import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import PageHeader from "../components/ui/PageHeader";
import LanguageSwitcher from "../components/LanguageSwitcher";

// Personal account and preferences page.
export default function AccountPage() {
  const { user, loading } = useAuth();

  const { i18n } = useTranslation();

  const chinese = i18n.language.toLowerCase().startsWith("zh");

  if (loading) {
    return (
      <Card variant="default" padding="lg">
        <p role="status" className="app-helper-text">
          {chinese ? "正在加载账号..." : "Loading your account..."}
        </p>
      </Card>
    );
  }

  if (!user) {
    return (
      <Card variant="default" padding="lg">
        <h2 className="app-section-title">
          {chinese ? "请先登录" : "Sign in to continue"}
        </h2>

        <Link to="/login" className="app-btn-primary mt-4 inline-flex">
          {chinese ? "登录" : "Sign in"}
        </Link>
      </Card>
    );
  }

  return <AccountContent key={user.uid} />;
}

// Keep account-specific state isolated by user ID.
function AccountContent() {
  const { t, i18n } = useTranslation();

  const chinese = i18n.language.toLowerCase().startsWith("zh");

  const { user, idToken, verifyEmail, resetPassword, signOut } = useAuth();

  const queryClient = useQueryClient();

  const uid = user?.uid;

  const queryKey = ["account", "profile", uid];

  const [busy, setBusy] = useState<
    "verification" | "refresh" | "password" | "notifications" | "signout" | null
  >(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [emailVerified, setEmailVerified] = useState(
    user?.emailVerified ?? false,
  );

  const profileQuery = useQuery({
    queryKey,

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

    enabled: Boolean(uid && idToken),
    staleTime: 60000,
    retry: 1,
  });

  const preferences = profileQuery.data?.preferences;

  const hasPasswordProvider =
    user?.providerData.some((provider) => provider.providerId === "password") ??
    false;

  const hasGoogleProvider =
    user?.providerData.some(
      (provider) => provider.providerId === "google.com",
    ) ?? false;

  const initials = (user?.displayName || user?.email || "U")
    .slice(0, 1)
    .toUpperCase();

  function clearMessages() {
    setMessage("");
    setError("");
  }

  // Update notification preferences in Firestore.
  async function handleNotifications(enabled: boolean): Promise<void> {
    if (busy || !preferences) return;

    const currentUser = auth.currentUser;

    if (!currentUser || currentUser.uid !== uid) {
      return;
    }

    setBusy("notifications");
    clearMessages();

    try {
      const token = await currentUser.getIdToken();

      if (auth.currentUser !== currentUser) {
        return;
      }

      await updateUserPreferences(token, {
        notificationsEnabled: enabled,
      });

      if (auth.currentUser !== currentUser) {
        return;
      }

      await queryClient.invalidateQueries({
        queryKey,
      });

      setMessage(
        chinese ? "通知偏好已保存。" : "Notification preference saved.",
      );
    } catch {
      setError(
        chinese
          ? "无法保存通知偏好，请重试。"
          : "Unable to save notification preference.",
      );
    } finally {
      setBusy(null);
    }
  }

  // Send an email verification message.
  async function handleVerification() {
    if (busy) return;

    setBusy("verification");
    clearMessages();

    try {
      await verifyEmail();

      setMessage(
        chinese
          ? "验证邮件已发送，请检查您的邮箱。"
          : "Verification email sent. Please check your inbox.",
      );
    } catch {
      setError(
        chinese
          ? "无法发送验证邮件，请稍后重试。"
          : "Unable to send verification email. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  // Refresh the Firebase email verification status.
  async function handleRefreshVerification() {
    if (busy) return;

    const currentUser = auth.currentUser;

    if (!currentUser || currentUser.uid !== uid) {
      return;
    }

    setBusy("refresh");
    clearMessages();

    try {
      await currentUser.reload();

      if (auth.currentUser !== currentUser) {
        return;
      }

      await currentUser.getIdToken(true);

      setEmailVerified(currentUser.emailVerified);

      setMessage(
        currentUser.emailVerified
          ? chinese
            ? "邮箱已成功验证。"
            : "Your email is verified."
          : chinese
            ? "邮箱尚未验证，请检查验证邮件。"
            : "Email is not verified yet. Please check your inbox.",
      );
    } catch {
      setError(
        chinese
          ? "无法刷新验证状态。"
          : "Unable to refresh verification status.",
      );
    } finally {
      setBusy(null);
    }
  }

  // Send a password reset email.
  async function handlePasswordReset() {
    if (busy || !user?.email) return;

    setBusy("password");
    clearMessages();

    try {
      await resetPassword(user.email);

      setMessage(
        chinese
          ? "密码重置邮件已发送，请检查您的邮箱。"
          : "Password reset email sent. Please check your inbox.",
      );
    } catch {
      setError(
        chinese
          ? "无法发送密码重置邮件。"
          : "Unable to send password reset email.",
      );
    } finally {
      setBusy(null);
    }
  }

  // End the current authentication session.
  async function handleSignOut() {
    if (busy) return;

    setBusy("signout");
    clearMessages();

    try {
      await signOut();

      queryClient.removeQueries({
        queryKey: ["account", "profile", uid],
      });
    } catch {
      setError(
        chinese
          ? "退出登录失败，请重试。"
          : "Unable to sign out. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="app-page space-y-6">
      <PageHeader
        title={chinese ? "我的账号" : "My Account"}
        description={
          chinese
            ? "管理您的个人信息、安全设置和偏好。"
            : "Manage your profile, security, and personal preferences."
        }
      />

      {/* Operation feedback */}
      {message && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
        >
          {message}
        </div>
      )}

      {error && (
        <div role="alert" className="app-error-panel">
          {error}
        </div>
      )}

      {/* Personal information */}
      <Card variant="default" padding="lg">
        <h2 className="app-section-title">
          {chinese ? "个人信息" : "Personal Information"}
        </h2>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-nyu text-2xl font-bold text-white">
            {initials}
          </div>

          <div className="min-w-0">
            <h3 className="break-words text-xl font-bold text-app-text">
              {user?.displayName ||
                profileQuery.data?.displayName ||
                user?.email}
            </h3>

            <p className="mt-1 break-all text-sm text-app-muted">
              {user?.email}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 border-t border-app-border pt-5 sm:grid-cols-2">
          <div>
            <p className="app-helper-text">
              {chinese ? "登录方式" : "Sign-in method"}
            </p>

            <p className="mt-1 font-semibold">
              {[
                hasGoogleProvider ? "Google" : "",
                hasPasswordProvider
                  ? chinese
                    ? "邮箱和密码"
                    : "Email and password"
                  : "",
              ]
                .filter(Boolean)
                .join(" / ") || "Firebase"}
            </p>
          </div>

          <div>
            <p className="app-helper-text">
              {chinese ? "邮箱验证状态" : "Email verification"}
            </p>

            <p
              className={`mt-1 font-semibold ${
                emailVerified ? "text-green-700" : "text-amber-700"
              }`}
            >
              {emailVerified
                ? chinese
                  ? "已验证"
                  : "Verified"
                : chinese
                  ? "未验证"
                  : "Not verified"}
            </p>
          </div>
        </div>
      </Card>

      {/* Account security */}
      <Card variant="default" padding="lg">
        <h2 className="app-section-title">
          {chinese ? "账号安全" : "Account Security"}
        </h2>

        {!emailVerified && (
          <div className="mt-5 space-y-3">
            <p className="app-helper-text">
              {chinese
                ? "验证邮箱以确认您的邮箱所有权。"
                : "Verify your email address to confirm ownership."}
            </p>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                loading={busy === "verification"}
                disabled={busy !== null}
                onClick={() => void handleVerification()}
              >
                {chinese ? "发送验证邮件" : "Send verification email"}
              </Button>

              <Button
                variant="secondary"
                size="sm"
                loading={busy === "refresh"}
                disabled={busy !== null}
                onClick={() => void handleRefreshVerification()}
              >
                {chinese ? "刷新验证状态" : "Refresh verification"}
              </Button>
            </div>
          </div>
        )}

        {emailVerified && (
          <p className="mt-4 text-sm text-green-700">
            {chinese ? "您的邮箱已验证。" : "Your email address is verified."}
          </p>
        )}

        {hasPasswordProvider && (
          <div className="mt-5 space-y-3 border-t border-app-border pt-5">
            <p className="font-semibold">
              {chinese ? "重置密码" : "Reset password"}
            </p>

            <p className="app-helper-text">
              {chinese
                ? "向您的邮箱发送安全的密码重置链接。"
                : "Send a secure password reset link to your email."}
            </p>

            <Button
              variant="secondary"
              size="sm"
              loading={busy === "password"}
              disabled={busy !== null}
              onClick={() => void handlePasswordReset()}
            >
              {chinese ? "发送密码重置邮件" : "Send password reset email"}
            </Button>
          </div>
        )}

        {hasGoogleProvider && !hasPasswordProvider && (
          <p className="app-helper-text mt-4">
            {chinese
              ? "您的登录密码由 Google 管理。"
              : "Your sign-in password is managed by Google."}
          </p>
        )}
      </Card>

      {/* Personal preferences */}
      <Card variant="default" padding="lg">
        <h2 className="app-section-title">
          {chinese ? "个人偏好" : "Personal Preferences"}
        </h2>

        {profileQuery.isPending && (
          <p role="status" className="app-helper-text mt-4">
            {chinese ? "正在加载偏好设置..." : "Loading preferences..."}
          </p>
        )}

        {profileQuery.isError && (
          <div role="alert" className="app-error-panel mt-4">
            <p>
              {chinese
                ? "无法加载个人偏好。"
                : "Unable to load personal preferences."}
            </p>

            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => void profileQuery.refetch()}
            >
              {chinese ? "重试" : "Try again"}
            </Button>
          </div>
        )}

        {/* Language preference */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-semibold">
              {chinese ? "显示语言" : "Display language"}
            </p>

            <p className="app-helper-text mt-1">
              {chinese
                ? "选择您偏好的网站语言。"
                : "Choose your preferred application language."}
            </p>
          </div>

          <LanguageSwitcher />
        </div>

        {/* Notification preference */}
        <div className="mt-5 flex items-center justify-between gap-4 border-t border-app-border pt-5">
          <div>
            <p className="font-semibold">
              {chinese ? "交通通知偏好" : "Transit notifications preference"}
            </p>

            <p className="app-helper-text mt-1">
              {chinese
                ? "保存您的交通通知接收偏好。"
                : "Save your preference for transit notifications."}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-label={
              chinese ? "交通通知偏好" : "Transit notifications preference"
            }
            aria-checked={preferences?.notificationsEnabled ?? false}
            disabled={!preferences || busy !== null}
            onClick={() =>
              void handleNotifications(!preferences?.notificationsEnabled)
            }
            className={[
              "relative inline-flex h-7 w-12 shrink-0",
              "items-center rounded-full transition-colors",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "focus-visible:outline-2",
              "focus-visible:outline-offset-2",
              "focus-visible:outline-nyu",
              preferences?.notificationsEnabled ? "bg-nyu" : "bg-slate-300",
            ].join(" ")}
          >
            <span
              className={[
                "inline-block h-5 w-5 rounded-full",
                "bg-white shadow-sm transition-transform",
                preferences?.notificationsEnabled
                  ? "translate-x-6"
                  : "translate-x-1",
              ].join(" ")}
            />
          </button>
        </div>
      </Card>

      {/* Quick links */}
      <Card variant="default" padding="lg">
        <h2 className="app-section-title">
          {chinese ? "快捷操作" : "Quick Actions"}
        </h2>

        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/favorites" className="app-btn-primary">
            {t("nav.favorites")}
          </Link>

          <Link to="/journeys" className="app-btn-secondary">
            {t("nav.planTrip")}
          </Link>

          <Link to="/" className="app-btn-outline">
            {t("common.backToMap")}
          </Link>
        </div>
      </Card>

      {/* Sign out */}
      <Card variant="default" padding="lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="app-section-title">{t("auth.signOut")}</h2>

            <p className="app-helper-text mt-1">
              {chinese
                ? "退出当前设备上的登录会话。"
                : "End your current session on this device."}
            </p>
          </div>

          <Button
            variant="secondary"
            loading={busy === "signout"}
            disabled={busy !== null}
            onClick={() => void handleSignOut()}
          >
            {t("auth.signOut")}
          </Button>
        </div>
      </Card>
    </section>
  );
}
