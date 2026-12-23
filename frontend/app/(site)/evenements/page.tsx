'use client';

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Calendar } from '@primeicons/react';
import PageHero from '@/components/PageHero';
import Curve from '@/components/home/Curve';
import { apiGet, type EventItem } from '@/lib/api';
import { getToken } from '@/lib/auth';
import { downloadEventIcs } from '@/lib/calendar';

type Filter = 'all' | EventItem['kind'];

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tous' },
  { key: 'online_live', label: 'En ligne' },
  { key: 'in_person', label: 'Sur place' },
];

const PAST_PREVIEW = 6;

function formatWhen(date: Date, withYear = false) {
  const day = date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(withYear ? { year: 'numeric' } : {}),
  });
  if (withYear) return day;
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${day} à ${time}`;
}

function placeOf(event: EventItem) {
  if (event.kind === 'online_live') return 'En ligne';
  return [event.venueAddress, event.city].filter(Boolean).join(', ');
}

/** Position de la pastille dans sa colonne, de 0 (gauche) a 1 (droite). */
const sway = (i: number) => (1 + Math.sin(i * 1.5 - 0.9)) / 2;

/** Troncon de la courbe pour une ligne : elle passe par le centre de la pastille (voir .ev-node). */
function trackPath(i: number, count: number) {
  const x = (n: number) => 33.33 + sway(n) * 33.33;
  const here = x(i);
  const top = i === 0 ? here : (x(i - 1) + here) / 2;
  const bottom = i === count - 1 ? here : (here + x(i + 1)) / 2;
  return `M${top},0 Q${here},20 ${here},50 Q${here},80 ${bottom},100`;
}

export default function EventsPage() {
  const router = useRouter();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [pastEvents, setPastEvents] = useState<EventItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [filter, setFilter] = useState<Filter>('all');
  const [showAllPast, setShowAllPast] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [upcomingList, pastList] = await Promise.all([
        apiGet<EventItem[]>('/events'),
        apiGet<EventItem[]>('/events/past').catch(() => [] as EventItem[]),
      ]);
      setEvents(upcomingList);
      setPastEvents(pastList);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const live = useMemo(() => events.filter((e) => e.isLiveNow), [events]);
  const upcoming = useMemo(() => events.filter((e) => !e.isLiveNow), [events]);
  const shown = useMemo(
    () => (filter === 'all' ? upcoming : upcoming.filter((e) => e.kind === filter)),
    [upcoming, filter],
  );
  const countFor = (key: Filter) =>
    key === 'all' ? upcoming.length : upcoming.filter((e) => e.kind === key).length;
  const shownPast = showAllPast ? pastEvents : pastEvents.slice(0, PAST_PREVIEW);

  async function handleJoin(event: EventItem) {
    const token = getToken();
    if (!token) {
      router.push('/connexion');
      return;
    }

    setJoiningId(event.id);
    setMessage('');
    try {
      const res = await apiGet<{ streamUrl?: string }>(`/events/${event.id}/join`, token);
      if (!res.streamUrl) {
        setMessage('Pas de lien de diffusion pour cet événement.');
        return;
      }
      window.open(res.streamUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Impossible de rejoindre le live.');
    } finally {
      setJoiningId(null);
    }
  }

  return (
    <main className="home-page ev-page">
      <PageHero
        title="Événements"
        text="Lives en ligne et rencontres sur place, au rythme de la communauté."
        image="/hero/evenements.webp"
        alt="Artiste sur scène, la main levée"
        position="object-[center_30%]"
      >
        <Link href="/publier?type=evenement" className="home-cta-primary mt-6">
          Annoncer un événement
        </Link>
      </PageHero>

      <div className="mx-auto w-full max-w-[1100px] px-4 pb-12 pt-6 sm:px-5 md:px-8 md:pb-16">
        {message && (
          <p role="alert" className="mb-5 text-[15px] text-[#a32d2d]">
            {message}
          </p>
        )}

        {live.map((e) => (
          <section
            key={e.id}
            aria-label="En ce moment"
            className="home-live mb-4 flex flex-col gap-5 bg-white p-6 md:flex-row md:items-center md:justify-between md:px-10 md:py-7"
          >
            <div className="min-w-0">
              <p className="flex items-center gap-2.5 text-sm font-medium text-[#b03f2f]">
                <span className="home-live-dot" aria-hidden />
                {e.kind === 'online_live' ? `En direct de ${e.city}` : 'En ce moment, sur place'}
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold leading-tight md:text-[1.75rem]">
                {e.title}
              </h2>
              <p className="mt-1.5 text-[15px] text-[rgba(20,32,28,0.7)]">
                Avec {e.organizer.fullName}
                {e.kind === 'in_person' && `, ${placeOf(e)}`}
              </p>
            </div>
            {e.kind === 'online_live' && (
              <button
                type="button"
                onClick={() => void handleJoin(e)}
                disabled={joiningId === e.id}
                className="home-btn-forest w-fit flex-shrink-0 disabled:opacity-60"
              >
                {joiningId === e.id ? 'Ouverture…' : 'Rejoindre'}
              </button>
            )}
          </section>
        ))}

        <section className={`ev-layout ${live.length > 0 ? 'mt-10 md:mt-14' : ''}`}>
          <div className="ev-side">
            <h2 className="font-display text-[1.6rem] font-semibold leading-tight tracking-tight md:text-[2.25rem]">
              À venir
            </h2>
            {upcoming.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrer les événements">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={filter === f.key}
                    onClick={() => setFilter(f.key)}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                      filter === f.key
                        ? 'border-[var(--amani-forest)] bg-[var(--amani-forest)] text-white'
                        : 'border-[rgba(30,77,61,0.14)] bg-white text-[rgba(20,32,28,0.75)] hover:border-[rgba(30,77,61,0.35)]'
                    }`}
                  >
                    {f.label} ({countFor(f.key)})
                  </button>
                ))}
              </div>
            )}
          </div>

          {status === 'loading' ? (
            <p role="status" className="py-6 text-[15px] text-[rgba(20,32,28,0.7)]">
              Chargement des événements…
            </p>
          ) : status === 'error' ? (
            <div role="alert" className="home-live bg-white p-6 md:px-10">
              <p className="text-[15px]">Les événements n&apos;ont pas pu être chargés. Vérifie ta connexion.</p>
              <button type="button" onClick={() => void load()} className="home-btn-forest mt-4">
                Réessayer
              </button>
            </div>
          ) : shown.length === 0 ? (
            <p className="home-live bg-white p-6 text-[15px] text-[rgba(20,32,28,0.75)] md:px-10">
              {upcoming.length > 0
                ? 'Aucun événement de ce type pour le moment.'
                : 'Rien de prévu pour le moment. Les prochains lives et rencontres apparaîtront ici.'}
            </p>
          ) : (
            <ol>
              {shown.map((e, i) => {
                const date = new Date(e.startsAt);
                return (
                  <li key={e.id} className="ev-row">
                    <div className="ev-track" style={{ '--sway': sway(i) } as CSSProperties}>
                      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
                        <path d={trackPath(i, shown.length)} vectorEffect="non-scaling-stroke" />
                      </svg>
                      <span aria-hidden className={`ev-node ${e.kind === 'in_person' ? 'is-place' : ''}`}>
                        <span className="font-display text-[1.4rem] font-semibold leading-none md:text-[1.75rem]">
                          {date.getDate()}
                        </span>
                        <span className="mt-0.5 text-xs leading-none md:text-[13px]">
                          {date.toLocaleDateString('fr-FR', { month: 'short' })}
                        </span>
                      </span>
                    </div>
                    <div className="ev-body">
                      <div className="min-w-0">
                        <h3 className="font-display text-[1.2rem] font-semibold leading-snug md:text-[1.4rem]">
                          {e.title}
                        </h3>
                        <p className="mt-1 text-[15px] text-[rgba(20,32,28,0.8)] first-letter:uppercase">
                          <time dateTime={date.toISOString()}>{formatWhen(date)}</time>
                        </p>
                        <p className="mt-0.5 text-[15px] text-[rgba(20,32,28,0.65)]">
                          <span
                            className={`font-medium ${
                              e.kind === 'in_person' ? 'text-[#7d5a37]' : 'text-[var(--amani-forest)]'
                            }`}
                          >
                            {placeOf(e)}
                          </span>
                          , avec {e.organizer.fullName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadEventIcs(e)}
                        className="ev-agenda"
                        aria-label={`Ajouter à mon agenda : ${e.title}`}
                      >
                        <Calendar size={16} aria-hidden />
                        Ajouter à mon agenda
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {pastEvents.length > 0 && (
        <div className="home-closing text-[var(--amani-mist)]">
          <Curve shape="fall" />
          <div className="bg-[var(--amani-mist)] text-[var(--amani-ink)]">
            <section className="mx-auto w-full max-w-[1100px] px-4 pb-14 pt-6 sm:px-5 md:px-8 md:pb-20">
              <h2 className="font-display text-[1.6rem] font-semibold leading-tight tracking-tight md:text-[2.25rem]">
                Déjà passés
              </h2>
              <ul className="mt-6 grid gap-x-12 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                {shownPast.map((e) => (
                  <li key={e.id}>
                    <p className="font-display text-lg font-semibold leading-snug">{e.title}</p>
                    <p className="mt-0.5 text-sm text-[rgba(20,32,28,0.7)] first-letter:uppercase">
                      {formatWhen(new Date(e.startsAt), true)}
                    </p>
                    <p className="text-sm text-[rgba(20,32,28,0.7)]">
                      {e.kind === 'online_live' ? 'En ligne' : e.city}, avec {e.organizer.fullName}
                    </p>
                  </li>
                ))}
              </ul>
              {pastEvents.length > PAST_PREVIEW && !showAllPast && (
                <button
                  type="button"
                  onClick={() => setShowAllPast(true)}
                  className="mt-8 text-[15px] font-medium text-[var(--amani-forest)] underline decoration-[var(--amani-bronze)] decoration-2 underline-offset-[6px]"
                >
                  Voir les {pastEvents.length - PAST_PREVIEW} autres
                </button>
              )}
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
