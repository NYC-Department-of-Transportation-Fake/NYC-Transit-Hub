import type { Arrival, FeedStatus } from "../types/transit";
import i18n from "../i18n.ts";

// Format arrival time
export function formatTime(iso: string): string {
  const locale = i18n.language?.toLowerCase().startsWith("zh")
    ? "zh-CN"
    : "en-US";

  return new Date(iso).toLocaleString(locale, {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });
}

// Display arrival countdown
export function arrivalLabel(arrival: Arrival, nowMs: number): string {
  const time = arrival.arrivalTime ?? arrival.departureTime;

  if (!time) {
    return i18n.t("transitPresentation.timeUnavailable", {
      defaultValue: "Time unavailable",
    });
  }

  const remaining = Date.parse(time) - nowMs;

  if (!Number.isFinite(remaining)) {
    return i18n.t("transitPresentation.timeUnavailable", {
      defaultValue: "Time unavailable",
    });
  }

  if (remaining < 0) {
    return i18n.t("transitPresentation.passed", { defaultValue: "Passed" });
  }

  if (remaining < 60000) {
    return i18n.t("transitPresentation.due", { defaultValue: "Due" });
  }

  return i18n.t("transitPresentation.minutes", {
    count: Math.ceil(remaining / 60000),
    defaultValue: "{{count}} min",
  });
}

// Check whether feed data is stale
export function isFeedStale(feed: FeedStatus, nowMs: number): boolean {
  const source = Date.parse(feed.sourceUpdatedAt);
  const fetched = Date.parse(feed.fetchedAt);

  return (
    feed.stale ||
    feed.refreshFailed ||
    !Number.isFinite(source) ||
    !Number.isFinite(fetched) ||
    nowMs - source > 5 * 60000 ||
    nowMs - fetched >= 10 * 60000
  );
}

// Check whether feed data has expired
export function isFeedExpired(feed: FeedStatus, nowMs: number): boolean {
  return [feed.sourceUpdatedAt, feed.fetchedAt].some(
    (time) =>
      !Number.isFinite(Date.parse(time)) ||
      nowMs - Date.parse(time) >= 10 * 60000,
  );
}

// MTA subway line colors
// Synchronized with GTFS route geometry and backend route data.
const ROUTE_COLORS: Record<string, string> = {
  // Broadway–Seventh Avenue Line
  "1": "#D82233",
  "2": "#D82233",
  "3": "#D82233",

  // Lexington Avenue Line
  "4": "#009952",
  "5": "#009952",
  "5X": "#009952",
  "6": "#009952",
  "6X": "#009952",

  // Flushing Line
  "7": "#9A38A1",
  "7X": "#9A38A1",

  // Eighth Avenue Line
  A: "#0062CF",
  C: "#0062CF",
  E: "#0062CF",

  // Sixth Avenue Line
  B: "#EB6800",
  D: "#EB6800",
  F: "#EB6800",
  FX: "#EB6800",
  M: "#EB6800",

  // Crosstown Line
  G: "#799534",

  // Nassau Street Line
  J: "#8E5C33",
  Z: "#8E5C33",

  // Canarsie Line
  L: "#7C858C",

  // Broadway Line
  N: "#F6BC26",
  Q: "#F6BC26",
  R: "#F6BC26",
  W: "#F6BC26",

  // Shuttle services
  S: "#7C858C",
  GS: "#7C858C",
  FS: "#7C858C",
  H: "#7C858C",

  // Staten Island Railway
  SI: "#08179C",
  SIR: "#08179C",
};

// Return subway line background color
export function getRouteColor(routeId: string): string {
  const normalizedId = routeId.trim().toUpperCase();

  return ROUTE_COLORS[normalizedId] ?? "#64748B";
}

// Return MTA-style subway line text color
// Yellow routes use black text; all other routes use white text.
export function getRouteTextColor(routeId: string): string {
  const color = getRouteColor(routeId);

  return color === "#F6BC26" ? "#000000" : "#FFFFFF";
}
