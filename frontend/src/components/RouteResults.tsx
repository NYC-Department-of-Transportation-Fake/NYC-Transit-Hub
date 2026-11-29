import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { JourneyResult, JourneyStation } from "../types/journey";

import { getRouteColor } from "../services/transitPresentation";

import JourneyMap from "./JourneyMap";

import Card from "./ui/Card";
import RouteBadge from "./ui/RouteBadge";

// Component properties
type RouteResultsProps = {
  from: string;
  to: string;
  journey?: JourneyResult;
};

// Station link properties
type StationLinkProps = {
  station: JourneyStation;
  emphasized?: boolean;
  isDemo: boolean;
};

// Journey statistic properties
type JourneyStatisticProps = {
  label: string;
  value: string | number;
};

// Reusable journey statistic
function JourneyStatistic({ label, value }: JourneyStatisticProps) {
  return (
    <div className="min-w-0 rounded-lg bg-slate-100 p-2 text-center sm:p-4">
      <p className="text-xs text-app-muted sm:text-sm">{label}</p>

      <p className="mt-1 break-words text-lg font-bold text-app-text sm:text-2xl">
        {value}
      </p>
    </div>
  );
}

// Display a station name with optional navigation
function StationLink({
  station,
  emphasized = false,
  isDemo,
}: StationLinkProps) {
  const { t } = useTranslation();
  const textClass = emphasized
    ? "text-sm font-semibold sm:text-base"
    : "text-xs sm:text-sm";

  // Mock stations do not have real backend records
  if (isDemo || !station.id.trim() || station.id.startsWith("demo-")) {
    return (
      <span
        className={`break-words ${
          emphasized ? "text-app-text" : "text-app-muted"
        } ${textClass}`}
      >
        {station.name}
      </span>
    );
  }

  // Navigate to a real station detail page
  return (
    <Link
      to={`/stations/${encodeURIComponent(station.id)}`}
      className={`break-words text-nyu underline underline-offset-2 hover:text-nyu-hover focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-nyu ${textClass}`}
      aria-label={t("routeResults.stationLink", { name: station.name })}
    >
      {station.name}
    </Link>
  );
}

// Journey results component
export default function RouteResults({ from, to, journey }: RouteResultsProps) {
  // Generate unique accessibility IDs
  const { t } = useTranslation();
  const componentId = useId();

  const headingId = `${componentId}-heading`;

  const detailsHeadingId = `${componentId}-details`;

  // Identify mock journeys
  const isDemo = journey?.id.startsWith("demo-") ?? false;

  return (
    <section aria-labelledby={headingId} className="mt-6 min-w-0">
      {/* Shared Results Card */}
      <Card variant="default" padding="lg">
        {/* Section Title */}
        <h2 id={headingId} className="app-section-title">
          {t("routeResults.title")}
        </h2>

        {/* Starting and Destination Stations */}
        <div className="mt-4 space-y-2 break-words text-sm text-app-text sm:space-y-3 sm:text-base">
          <p>
            <strong>{t("routeResults.from")}</strong>{" "}
            {journey ? (
              <StationLink station={journey.from} emphasized isDemo={isDemo} />
            ) : (
              from
            )}
          </p>

          <p>
            <strong>{t("routeResults.to")}</strong>{" "}
            {journey ? (
              <StationLink station={journey.to} emphasized isDemo={isDemo} />
            ) : (
              to
            )}
          </p>
        </div>

        {/* No Route Data */}
        {!journey ? (
          <div role="status" className="app-info-panel mt-4">
            {t("routeResults.noData")}
          </div>
        ) : (
          <div className="mt-5 sm:mt-6">
            {/* Journey Overview */}
            <div
              role="group"
              aria-label={t("routeResults.overview")}
              className="grid grid-cols-3 gap-2 sm:gap-4"
            >
              {/* Estimated Duration */}
              <JourneyStatistic
                label={t("routeResults.duration")}
                value={t("routeResults.minutes", { count: journey.totalDurationMinutes })}
              />

              {/* Total Stops */}
              <JourneyStatistic label={t("routeResults.stops")} value={journey.totalStops} />

              {/* Total Transfers */}
              <JourneyStatistic label={t("routeResults.transfers")} value={journey.transfers} />
            </div>

            {/* Journey Map */}
            <JourneyMap journey={journey} />

            {/* Journey Details */}
            <section
              aria-labelledby={detailsHeadingId}
              className="mt-6 min-w-0"
            >
              <h3 id={detailsHeadingId} className="app-section-title">
                {t("routeResults.details")}
              </h3>

              {/* Station Navigation Information */}
              {!isDemo ? (
                <p className="app-helper-text mt-1">
                  {t("routeResults.stationHint")}
                </p>
              ) : (
                <div className="app-warning-panel mt-3">
                  {t("routeResults.demoHint")}
                </div>
              )}

              {/* Journey Legs */}
              <ol className="mt-4 list-none space-y-4">
                {journey.legs.map((leg, index) => {
                  const routeColor = getRouteColor(leg.routeId);

                  const isFirstLeg = index === 0;

                  const isLastLeg = index === journey.legs.length - 1;

                  return (
                    <li key={`${journey.id}-${index}`} className="min-w-0">
                      {/* Transfer Information */}
                      {!isFirstLeg && (
                        <div className="app-warning-panel mb-4 flex flex-wrap items-center gap-2">
                          <svg
                            aria-hidden="true"
                            xmlns="http://www.w3.org/2000/svg"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="shrink-0"
                          >
                            <path d="M7 7h14" />
                            <path d="m17 3 4 4-4 4" />
                            <path d="M17 17H3" />
                            <path d="m7 13-4 4 4 4" />
                          </svg>

                          <span className="font-medium">{t("routeResults.transferTo")}</span>

                          {/* Shared Transfer Route Badge */}
                          <RouteBadge
                            routeId={leg.routeId}
                            size="sm"
                            className="h-7 min-w-7"
                          />

                          <span>{t("routeResults.trainAt")}</span>

                          <StationLink
                            station={leg.from}
                            emphasized
                            isDemo={isDemo}
                          />
                        </div>
                      )}

                      {/* Shared Journey Leg Card */}
                      <Card variant="outlined" padding="sm" className="sm:p-4">
                        {/* Subway Line Header */}
                        <div className="flex items-center gap-3">
                          {/* Shared Route Badge */}
                          <RouteBadge
                            routeId={leg.routeId}
                            size="md"
                            className="sm:h-9 sm:min-w-9 sm:text-base"
                          />

                          <div className="min-w-0 flex-1">
                            <h4 className="break-words text-sm font-semibold text-app-text sm:text-base">
                              {t("routeResults.takeTrain", { route: leg.routeId })}
                            </h4>

                            <p className="app-helper-text mt-1">
                              {t("routeResults.minutes", { count: leg.durationMinutes })}
                            </p>
                          </div>

                          {/* Journey Step Number */}
                          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-app-muted">
                            {t("routeResults.step", { number: index + 1 })}
                          </span>
                        </div>

                        {/* Station List */}
                        <ol
                          aria-label={t("routeResults.stationsOnTrain", { route: leg.routeId })}
                          className="ml-2 mt-4 list-none border-l-4 pl-3 sm:ml-4 sm:pl-5"
                          style={{
                            borderColor: routeColor,
                          }}
                        >
                          {/* Starting Station */}
                          <li className="relative">
                            {/* Station Marker */}
                            <span
                              aria-hidden="true"
                              className="absolute -left-[21px] top-1 h-3 w-3 rounded-full border-2 bg-white sm:-left-[29px]"
                              style={{
                                borderColor: routeColor,
                              }}
                            />

                            <StationLink
                              station={leg.from}
                              emphasized
                              isDemo={isDemo}
                            />

                            <p className="app-helper-text mt-1">
                              {isFirstLeg
                                ? t("routeResults.board")
                                : t("routeResults.boardConnecting")}
                            </p>
                          </li>

                          {/* Intermediate Stops */}
                          {leg.stops
                            .filter(
                              (station) =>
                                station.id !== leg.from.id &&
                                station.id !== leg.to.id,
                            )
                            .map((station, stopIndex) => (
                              <li
                                key={`${station.id}-${stopIndex}`}
                                className="relative mt-3"
                              >
                                {/* Intermediate Station Marker */}
                                <span
                                  aria-hidden="true"
                                  className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-white sm:-left-[27px]"
                                  style={{
                                    border: `2px solid ${routeColor}`,
                                  }}
                                />

                                <StationLink
                                  station={station}
                                  isDemo={isDemo}
                                />
                              </li>
                            ))}

                          {/* Destination or Transfer Station */}
                          <li className="relative mt-3">
                            {/* Final Station Marker */}
                            <span
                              aria-hidden="true"
                              className="absolute -left-[21px] top-1 h-3 w-3 rounded-full border-2 bg-white sm:-left-[29px]"
                              style={{
                                borderColor: routeColor,
                              }}
                            />

                            <StationLink
                              station={leg.to}
                              emphasized
                              isDemo={isDemo}
                            />

                            <p
                              className={`mt-1 text-xs font-medium ${
                                isLastLeg
                                  ? "text-app-success"
                                  : "text-app-muted"
                              }`}
                            >
                              {isLastLeg
                                ? t("routeResults.arrive")
                                : t("routeResults.transferAnother")}
                            </p>
                          </li>
                        </ol>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
        )}
      </Card>
    </section>
  );
}
