import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNotifications } from "../hooks/useNotifications";
import Button from "./ui/Button";

export default function NotificationBell() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);

  const {
    notifications,
    unreadCount,
    hasFavoriteRoutes,
    loading,
    error,
    refreshing,
    markAsRead,
    markAllAsRead,
    refresh,
  } = useNotifications();

  // Close when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return;

    function handleClick(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        bellRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={bellRef}
        type="button"
        aria-label={`${t("notifications.title")} (${unreadCount})`}
        aria-expanded={open}
        aria-controls={open ? "notification-panel" : undefined}
        onClick={() => setOpen((current) => !current)}
        className="relative flex h-11 w-11 items-center justify-center rounded-lg border border-app-border bg-app-surface text-nyu hover:bg-nyu-light focus-visible:ring-2 focus-visible:ring-nyu"
      >
        <svg
          aria-hidden="true"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          id="notification-panel"
          aria-labelledby="notification-heading"
          className="fixed left-3 right-3 top-24 z-[1500] max-h-[75vh] overflow-auto rounded-xl border border-app-border bg-app-surface p-4 text-app-text shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="notification-heading"
              className="text-lg font-bold"
            >
              {t("notifications.title")}
            </h2>

            <button
              type="button"
              aria-label={t("notifications.close")}
              onClick={() => {
                setOpen(false);
                bellRef.current?.focus();
              }}
              className="rounded-md px-2 py-1 text-xl hover:bg-nyu-light"
            >
              &times;
            </button>
          </div>

          <p className="mt-1 text-sm text-app-muted">
            {t("notifications.description")}
          </p>

          <p
            aria-live="polite"
            className="mt-2 text-sm font-semibold text-nyu"
          >
            {t("notifications.unreadCount", {
              count: unreadCount,
            })}
          </p>

          <div className="my-3 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!hasFavoriteRoutes || refreshing}
              onClick={refresh}
            >
              {refreshing
                ? t("notifications.refreshing")
                : t("notifications.refresh")}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={unreadCount === 0}
              onClick={markAllAsRead}
            >
              {t("notifications.markAllAsRead")}
            </Button>
          </div>

          {loading && (
            <p role="status" className="py-4 text-sm text-app-muted">
              {t("notifications.loading")}
            </p>
          )}

          {error && (
            <p role="alert" className="app-error-panel my-3">
              {t("notifications.error")}
            </p>
          )}

          {!loading && !error && !hasFavoriteRoutes && (
            <div className="rounded-lg bg-nyu-light p-4 text-sm">
              {t("notifications.noFavorites")}
            </div>
          )}

          {!loading &&
            !error &&
            hasFavoriteRoutes &&
            notifications.length === 0 && (
              <p className="py-5 text-sm text-app-muted">
                {t("notifications.empty")}
              </p>
            )}

          {notifications.length > 0 &&
            i18n.language.toLowerCase().startsWith("zh") && (
              <p className="mb-3 text-xs text-app-muted">
                {t("notifications.originalLanguage")}
              </p>
            )}

          <div className="space-y-3">
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={`rounded-lg border p-3 ${
                  notification.isRead
                    ? "border-app-border"
                    : "border-nyu bg-nyu-light"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-nyu">
                    {notification.routes.join(" · ")}
                  </span>

                  <span className="text-xs font-medium">
                    {notification.isRead
                      ? t("notifications.read")
                      : t("notifications.unread")}
                  </span>
                </div>

                {notification.upcoming && (
                  <p className="mt-1 text-xs text-app-muted">
                    {t("serviceStatus.upcoming")}
                  </p>
                )}

                <h3 className="mt-2 break-words text-sm font-semibold">
                  {notification.title}
                </h3>

                {notification.description && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer text-nyu">
                      {t("notifications.viewDetails")}
                    </summary>

                    <p className="mt-2 whitespace-pre-line break-words">
                      {notification.description}
                    </p>

                    {notification.period && (
                      <p className="mt-2 text-xs text-app-muted">
                        {notification.period}
                      </p>
                    )}
                  </details>
                )}

                {!notification.isRead && (
                  <button
                    type="button"
                    onClick={() => markAsRead(notification.id)}
                    className="mt-3 text-sm font-semibold text-nyu underline"
                  >
                    {t("notifications.markAsRead")}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
