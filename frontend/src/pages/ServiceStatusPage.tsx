import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { fetchAlerts, fetchFacilities } from '../services/mta';
import FavoriteRoutes from '../components/FavoriteRoutes';

const formatTime = (time: number, locale: string) => new Date(time).toLocaleString(locale, { timeZone: 'America/New_York', timeZoneName: 'short' });

export default function ServiceStatusPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';

  const translateValue = (value: unknown): string => {
    const original = String(value ?? '');
    switch (original.trim().toLowerCase()) {
      case 'out of service': return t('serviceStatus.outOfService');
      case 'in service': return t('serviceStatus.inService');
      case 'elevator': return t('serviceStatus.elevator');
      case 'escalator': return t('serviceStatus.escalator');
      case 'true':
      case 'yes': return t('serviceStatus.yes');
      case 'false':
      case 'no': return t('serviceStatus.no');
      case 'unknown': return t('serviceStatus.unknown');
      case 'planned work': return t('serviceStatus.plannedWork');
      case 'delays': return t('serviceStatus.delays');
      case 'service change': return t('serviceStatus.serviceChange');
      case 'suspended': return t('serviceStatus.suspended');
      case 'good service': return t('serviceStatus.goodService');
      default: return original;
    }
  };
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const alertsQuery = useQuery({ queryKey: ['mta', 'alerts'], queryFn: ({ signal }) => fetchAlerts(signal), refetchInterval: 60000, staleTime: 30000 });
  const facilitiesQuery = useQuery({ queryKey: ['mta', 'facilities'], queryFn: ({ signal }) => fetchFacilities(signal), refetchInterval: 60000, staleTime: 30000 });
  const allAlerts = alertsQuery.data?.alerts ?? [];
  const allFacilities = facilitiesQuery.data?.facilities ?? [];
  const routes = [...new Set([...allAlerts.flatMap(item => item.routes), ...allFacilities.flatMap(item => item.routes)])].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const [alertLimit, setAlertLimit] = useState(10);
  const [facilityLimit, setFacilityLimit] = useState(20);
  const [route, setRoute] = useState('');
  const [search, setSearch] = useState('');
  const [outagesOnly, setOutagesOnly] = useState(false);
  const alerts = allAlerts.filter(alert => !route || alert.routes.includes(route));
  const facilities = allFacilities.filter(facility =>
    (!route || facility.routes.includes(route)) &&
    facility.stationName.toLowerCase().includes(search.trim().toLowerCase()) &&
    (!outagesOnly || facility.status === 'Out of service'),
  );

  return (
    <section className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-nyu">{t('serviceStatus.eyebrow')}</p>
        <h2 className="mt-2 text-3xl font-bold">{t('serviceStatus.title')}</h2>
        <p className="mt-2 text-slate-600">{t('serviceStatus.description')}</p>
      </div>

      <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <p><strong>{t('serviceStatus.officialFeeds')}</strong> {t('serviceStatus.feedNotice')}</p>
        <p className="mt-2 text-sm">{t('serviceStatus.accessibilityNotice')}</p>
        <a className="mt-2 inline-block underline" href="https://www.mta.info" target="_blank" rel="noreferrer">{t('serviceStatus.mtaTravelInfo')}</a>
      </div>
      <button type="button" disabled={alertsQuery.isFetching || facilitiesQuery.isFetching} onClick={() => { void alertsQuery.refetch(); void facilitiesQuery.refetch(); }} className="rounded-lg bg-nyu px-4 py-2 font-semibold text-white disabled:opacity-50">
        {alertsQuery.isFetching || facilitiesQuery.isFetching ? t('serviceStatus.refreshing') : t('serviceStatus.refreshData')}
      </button>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <label htmlFor="service-route" className="block font-semibold">{t('serviceStatus.filterLine')}</label>
        <select id="service-route" value={route} onChange={event => { setRoute(event.target.value); setAlertLimit(10); setFacilityLimit(20); }} className="mt-2 w-full rounded-lg border border-slate-400 bg-white p-3 sm:w-64">
          <option value="">{t('serviceStatus.allLines')}</option>
          {routes.map(line => <option key={line} value={line}>{t('serviceStatus.train', { line })}</option>)}
        </select>
      </div>

      <FavoriteRoutes />
      
      <section aria-labelledby="notices-heading" className="space-y-3">
        <h3 id="notices-heading" className="text-xl font-bold">{t('serviceStatus.notices')} <span className="text-base font-normal text-slate-600">({alerts.length})</span></h3>
        {alertsQuery.data && alerts.length === 0 && <p className="rounded-xl bg-white p-5">{t('serviceStatus.noNotices')}</p>}
        {alertsQuery.isPending && <p role="status">{t('serviceStatus.loadingNotices')}</p>}
        {alertsQuery.isError && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{t('serviceStatus.noticesError')} {alertsQuery.data ? t('serviceStatus.oldNotices') : t('serviceStatus.noticesUnavailable')}</p>}
        {alertsQuery.data && <p className="text-sm text-slate-600">{t('serviceStatus.feedTimestamp')} {formatTime(alertsQuery.data.sourceUpdatedAt, locale)} · {t('serviceStatus.retrieved')} {formatTime(alertsQuery.data.fetchedAt, locale)}</p>}
        {alertsQuery.data && now - alertsQuery.data.sourceUpdatedAt > 5 * 60000 && <p role="status" className="text-amber-900">{t('serviceStatus.staleNotices')}</p>}
        {alerts.slice(0, alertLimit).map(alert => (
          <details key={alert.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <summary className="cursor-pointer">
              <span className="font-semibold text-nyu">{alert.routes.join(' · ') || t('serviceStatus.systemNotice')} · {translateValue(alert.status)}{alert.upcoming ? ' · ' + t('serviceStatus.upcoming') : ''}</span>
              <span className="mt-2 block text-lg font-semibold">{alert.title}</span>
              <span className="mt-1 block text-sm text-slate-600">{t('serviceStatus.expandDetails')}</span>
            </summary>
            <p className="mt-4 whitespace-pre-line text-slate-700">{alert.description || t('serviceStatus.noDetails')}</p>
            {alert.period && <p className="mt-2 text-sm">{alert.period}</p>}
            {alert.advice && <p className="mt-2"><strong>{t('serviceStatus.travelAdvice')}</strong> {alert.advice}</p>}
          </details>
        ))}
        {alerts.length > alertLimit && <button type="button" onClick={() => setAlertLimit(limit => limit + 10)} className="rounded-lg border border-slate-400 bg-white px-4 py-2">{t('serviceStatus.moreNotices', { count: alerts.length - alertLimit })}</button>}
      </section>

      <section aria-labelledby="facilities-heading" className="space-y-4">
        <h3 id="facilities-heading" className="text-xl font-bold">{t('serviceStatus.facilities')}</h3>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="facility-search" className="block font-semibold">{t('serviceStatus.searchStation')}</label>
            <input id="facility-search" type="search" value={search} onChange={event => { setSearch(event.target.value); setFacilityLimit(20); }} placeholder={t('serviceStatus.searchPlaceholder')} className="mt-2 w-full rounded-lg border border-slate-400 bg-white p-3" />
          </div>
          <label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={outagesOnly} onChange={event => { setOutagesOnly(event.target.checked); setFacilityLimit(20); }} className="h-4 w-4" /> {t('serviceStatus.outagesOnly')}</label>
        </div>
        <p role="status" className="text-sm text-slate-600">{t('serviceStatus.facilityCount', { count: facilities.length })}</p>
        {facilitiesQuery.isPending && <p role="status">{t('serviceStatus.loadingFacilities')}</p>}
        {facilitiesQuery.isError && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{t('serviceStatus.facilitiesError')} {facilitiesQuery.data ? t('serviceStatus.oldFacilities') : t('serviceStatus.facilitiesUnavailable')}</p>}
        {facilitiesQuery.data && <p className="text-sm text-slate-600">{t('serviceStatus.retrieved')} {formatTime(facilitiesQuery.data.fetchedAt, locale)}. {t('serviceStatus.noFacilityTimestamp')}</p>}
        {facilitiesQuery.data && now - facilitiesQuery.data.fetchedAt > 5 * 60000 && <p role="status" className="text-amber-900">{t('serviceStatus.staleFacilities')}</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {facilities.slice(0, facilityLimit).map(facility => (
            <article key={facility.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className={`text-sm font-bold ${facility.status === 'Out of service' ? 'text-red-800' : 'text-slate-700'}`}>{translateValue(facility.status)}</p>
              <h4 className="mt-2 text-lg font-bold">{facility.stationName}</h4>
              <p className="mt-1 text-sm text-nyu">{facility.routes.join(' · ')}</p>
              <p className="mt-3 font-medium">{translateValue(facility.type)} · {facility.location}</p>
              <p className="mt-2 text-sm text-slate-600">{facility.note}</p>
              <p className="mt-2 text-sm">{t('serviceStatus.equipment')} {facility.id} · {t('serviceStatus.adaPathway')} {translateValue(facility.ada)}</p>
              {facility.outageStart && <p className="mt-2 text-sm">{t('serviceStatus.outageStart')} {facility.outageStart}</p>}
              {facility.estimatedReturn && <p className="mt-2 text-sm">{t('serviceStatus.estimatedReturn')} {facility.estimatedReturn} {t('serviceStatus.subjectToChange')}</p>}
              {facility.status === 'Out of service' && facility.alternative && <details className="mt-3"><summary className="cursor-pointer font-semibold text-nyu">{t('serviceStatus.alternatives')}</summary><p className="mt-2 whitespace-pre-line text-sm">{facility.alternative}</p></details>}
            </article>
          ))}
        </div>
        {facilities.length > facilityLimit && <button type="button" onClick={() => setFacilityLimit(limit => limit + 20)} className="rounded-lg border border-slate-400 bg-white px-4 py-2">{t('serviceStatus.moreFacilities', { count: facilities.length - facilityLimit })}</button>}
        {facilitiesQuery.data && facilities.length === 0 && <p className="rounded-xl bg-white p-5">{t('serviceStatus.noFacilities')}</p>}
      </section>
    </section>
  );
}
