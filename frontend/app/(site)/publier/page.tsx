'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Upload } from '@primeicons/react';
import PageHero from '@/components/PageHero';
import KindPicker, { type PublishKind } from '@/components/publish/KindPicker';
import PublishPreview from '@/components/publish/PublishPreview';
import { apiGet, apiPost, apiUpload, type EventItem, type UserProfile } from '@/lib/api';
import {
  clearSession,
  getSessionUser,
  getToken,
  updateSessionUser,
  type SessionUser,
} from '@/lib/auth';
import { checkMediaFile, formatSize, readDuration } from '@/lib/mediaFile';

type Source = 'file' | 'link';
type Gate = 'loading' | 'auth' | 'visitor' | 'pending' | 'rejected' | 'blocked' | 'ok';

const TITLE_HINT: Record<PublishKind, string> = {
  music: 'Ex. Prière du matin',
  slam: 'Ex. Lettre à Kinshasa',
  poem: 'Ex. Le fleuve parle',
  event: 'Ex. Soirée de prière chantée',
};

const GATES: Record<
  Exclude<Gate, 'loading' | 'ok'>,
  { title: string; body: string; actions: { href: string; label: string }[] }
> = {
  auth: {
    title: 'Connecte-toi pour publier',
    body: "La publication est réservée aux artistes. Crée ton compte artiste : un administrateur le valide, puis tu peux partager tes œuvres et annoncer tes événements.",
    actions: [
      { href: '/connexion', label: 'Se connecter' },
      { href: '/inscription', label: 'Créer un compte' },
    ],
  },
  visitor: {
    title: 'Il te faut un compte artiste',
    body: 'Avec ton compte visiteur, tu peux écouter les œuvres et rejoindre les lives. Pour publier, inscris-toi en tant qu’artiste.',
    actions: [{ href: '/inscription', label: 'Créer un compte artiste' }],
  },
  pending: {
    title: 'Ton compte est en cours de validation',
    body: "Un administrateur vérifie ta demande. Tu pourras publier dès qu'elle sera acceptée.",
    actions: [{ href: '/profil/moi', label: 'Voir mon profil' }],
  },
  rejected: {
    title: "Ta demande artiste n'a pas été acceptée",
    body: "Contacte l'équipe Amani si tu penses que c'est une erreur.",
    actions: [{ href: '/', label: "Retour à l'accueil" }],
  },
  blocked: {
    title: 'Ton compte artiste est bloqué',
    body: "Tu ne peux plus publier pour le moment. Contacte l'équipe Amani pour en savoir plus.",
    actions: [{ href: '/', label: "Retour à l'accueil" }],
  },
};

function toSessionUser(profile: UserProfile): SessionUser {
  return {
    id: profile.id,
    fullName: profile.fullName,
    role: profile.role,
    verificationStatus: profile.verificationStatus,
  };
}

function gateFor(session: SessionUser | null): Gate {
  if (!session) return 'auth';
  if (session.role === 'admin') return 'ok';
  if (session.role === 'visitor') return 'visitor';
  if (session.verificationStatus === 'verified') return 'ok';
  return session.verificationStatus;
}

/** Date locale au format attendu par datetime-local. */
function localInputValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function PublishPage() {
  const [session, setSession] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  const [kind, setKind] = useState<PublishKind>('music');
  const [source, setSource] = useState<Source>('file');
  const [title, setTitle] = useState('');
  const [style, setStyle] = useState('');
  const [city, setCity] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [text, setText] = useState('');
  const [eventKind, setEventKind] = useState<EventItem['kind']>('online_live');
  const [startsAt, setStartsAt] = useState('');
  const [minDate, setMinDate] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [venueAddress, setVenueAddress] = useState('');

  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [published, setPublished] = useState<{ title: string; kind: PublishKind } | null>(null);
  // Evite de renvoyer un gros fichier si seule la derniere etape a echoue.
  const uploaded = useRef<{ file: File; url: string } | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setMinDate(localInputValue(new Date()));
    if (new URLSearchParams(window.location.search).get('type') === 'evenement') setKind('event');

    const token = getToken();
    if (!token) {
      setReady(true);
      return;
    }
    setSession(getSessionUser());

    void apiGet<UserProfile>('/users/me', token)
      .then((me) => {
        const next = toSessionUser(me);
        updateSessionUser(next);
        setSession(next);
      })
      .catch((err) => {
        // Seule une session expiree deconnecte : une coupure reseau garde la session.
        if (err instanceof Error && err.message === 'Unauthorized') {
          clearSession();
          setSession(null);
        }
      })
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (published) doneRef.current?.focus();
  }, [published]);

  const gate: Gate = ready ? gateFor(session) : 'loading';
  const isEvent = kind === 'event';
  const date = useMemo(() => (startsAt ? new Date(startsAt) : null), [startsAt]);

  function chooseFile(next: File | null) {
    const problem = next ? checkMediaFile(next) : '';
    setFileError(problem);
    setFile(problem ? null : next);
  }

  function resetForm() {
    setTitle('');
    setStyle('');
    setCity('');
    setExternalUrl('');
    setFile(null);
    setText('');
    setStartsAt('');
    setStreamUrl('');
    setVenueAddress('');
    uploaded.current = null;
  }

  async function publishEvent(token: string) {
    await apiPost(
      '/events',
      {
        title: title.trim(),
        kind: eventKind,
        city: city.trim(),
        startsAt: new Date(startsAt).toISOString(),
        ...(eventKind === 'online_live'
          ? { streamUrl: streamUrl.trim() }
          : { venueAddress: venueAddress.trim() }),
      },
      token,
    );
  }

  async function publishWork(token: string) {
    let content: Record<string, unknown>;

    if (source === 'link') {
      content = { sourceType: 'link', externalUrl: externalUrl.trim() };
    } else if (kind === 'poem') {
      content = { sourceType: 'text', textContent: text.trim() };
    } else {
      if (!file) throw new Error('Choisis un fichier audio ou vidéo.');
      const durationSeconds = await readDuration(file);
      if (uploaded.current?.file !== file) {
        setProgress(0);
        const res = await apiUpload<{ fileUrl: string }>('/works/upload', file, token, setProgress);
        uploaded.current = { file, url: res.fileUrl };
      }
      content = { sourceType: 'file', fileUrl: uploaded.current.url, durationSeconds };
    }

    await apiPost(
      '/works',
      {
        type: kind,
        title: title.trim(),
        style: style.trim() || undefined,
        city: city.trim() || undefined,
        ...content,
      },
      token,
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token) {
      setSession(null);
      return;
    }
    setSending(true);
    setError('');
    try {
      if (!title.trim()) throw new Error('Donne un titre à ta publication.');
      if (isEvent) await publishEvent(token);
      else await publishWork(token);
      setPublished({ title: title.trim(), kind });
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'La publication a échoué. Réessaie.');
    } finally {
      setSending(false);
      setProgress(null);
    }
  }

  return (
    <main className="home-page ev-page">
      <PageHero
        title="Publier"
        text="Ta voix compte. Partage un morceau, un slam, un poème, ou invite la communauté à un événement."
        image="/hero/amani-image.webp"
        alt="Microphone de scène"
        position="object-[30%_30%] md:object-[center_32%]"
      />

      <div className="mx-auto w-full max-w-[1100px] px-4 pb-14 pt-6 sm:px-5 md:px-8 md:pb-20">
        {gate === 'loading' ? (
          <p role="status" className="py-6 text-[15px] text-[rgba(20,32,28,0.7)]">
            Chargement…
          </p>
        ) : gate !== 'ok' ? (
          <section className="home-live bg-white p-6 md:p-10">
            <h2 className="font-display text-[1.6rem] font-semibold leading-tight tracking-tight md:text-[2rem]">
              {GATES[gate].title}
            </h2>
            <p className="mt-3 max-w-[58ch] text-base leading-relaxed text-[rgba(20,32,28,0.75)]">
              {GATES[gate].body}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {GATES[gate].actions.map((action, i) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className={i === 0 ? 'home-btn-forest' : 'home-btn-forest pub-btn-soft'}
                >
                  {action.label}
                </Link>
              ))}
            </div>
          </section>
        ) : published ? (
          <section className="home-live bg-white p-6 md:p-10">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--amani-forest)] text-white">
              <Check size={22} aria-hidden />
            </span>
            <h2
              ref={doneRef}
              tabIndex={-1}
              className="mt-5 break-words font-display text-[1.6rem] font-semibold leading-tight tracking-tight outline-none md:text-[2rem]"
            >
              « {published.title} » est {published.kind === 'event' ? 'annoncé' : 'en ligne'}
            </h2>
            <p className="mt-3 text-base text-[rgba(20,32,28,0.75)]">
              {published.kind === 'event'
                ? 'Toute la communauté le voit maintenant dans le calendrier.'
                : 'Toute la communauté peut maintenant le découvrir sur l’accueil.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={published.kind === 'event' ? '/evenements' : '/#nouveautes'}
                className="home-btn-forest"
              >
                {published.kind === 'event' ? 'Voir le calendrier' : "Voir sur l'accueil"}
              </Link>
              <button
                type="button"
                onClick={() => setPublished(null)}
                className="home-btn-forest pub-btn-soft"
              >
                Publier autre chose
              </button>
            </div>
          </section>
        ) : (
          <div className="pub-layout">
            <form onSubmit={handleSubmit}>
              <fieldset disabled={sending} className="pub-form">
                <KindPicker
                  value={kind}
                  onChange={(next) => {
                    setKind(next);
                    setError('');
                  }}
                />

                {isEvent ? (
                  <>
                    <Choice<EventItem['kind']>
                      legend="Où se passe l'événement ?"
                      name="eventKind"
                      value={eventKind}
                      onChange={setEventKind}
                      options={[
                        { key: 'online_live', label: 'En ligne' },
                        { key: 'in_person', label: 'Sur place' },
                      ]}
                    />
                    {eventKind === 'online_live' ? (
                      <Field
                        label="Lien de diffusion"
                        help="Le lien Zoom, YouTube ou Meet. Seuls les membres connectés pourront l'ouvrir."
                        type="url"
                        value={streamUrl}
                        onChange={setStreamUrl}
                        placeholder="https://"
                        required
                      />
                    ) : (
                      <Field
                        label="Adresse du lieu"
                        value={venueAddress}
                        onChange={setVenueAddress}
                        placeholder="Ex. Centre communautaire, Gombe"
                        required
                      />
                    )}
                    <Field
                      label="Date et heure"
                      type="datetime-local"
                      value={startsAt}
                      onChange={setStartsAt}
                      min={minDate}
                      required
                    />
                  </>
                ) : (
                  <>
                    <Choice<Source>
                      legend={kind === 'poem' ? 'Comment le partages-tu ?' : 'Où est ton enregistrement ?'}
                      name="source"
                      value={source}
                      onChange={setSource}
                      options={[
                        {
                          key: 'file',
                          label: kind === 'poem' ? "J'écris le texte ici" : 'Sur mon appareil',
                        },
                        { key: 'link', label: 'Déjà en ligne' },
                      ]}
                    />

                    {source === 'link' ? (
                      <Field
                        label="Lien"
                        help="YouTube, Spotify, SoundCloud, ou l'adresse directe d'un fichier audio."
                        type="url"
                        value={externalUrl}
                        onChange={setExternalUrl}
                        placeholder="https://"
                        required
                      />
                    ) : kind === 'poem' ? (
                      <label className="publish-field">
                        <span className="publish-field-label">Ton poème</span>
                        <textarea
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          rows={9}
                          maxLength={50000}
                          className="publish-input publish-textarea font-display text-lg leading-relaxed"
                          required
                        />
                      </label>
                    ) : (
                      <div>
                        <label
                          className={`pub-drop ${dragging ? 'is-over' : ''} ${file ? 'is-filled' : ''}`}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragging(true);
                          }}
                          onDragLeave={() => setDragging(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDragging(false);
                            if (!sending) chooseFile(e.dataTransfer.files[0] ?? null);
                          }}
                        >
                          <input
                            type="file"
                            accept="audio/*,video/mp4,video/webm,.mp3,.wav,.m4a,.ogg,.webm,.mp4"
                            className="sr-only"
                            aria-describedby="pub-file-help"
                            onChange={(e) => {
                              chooseFile(e.target.files?.[0] ?? null);
                              e.target.value = ''; // permet de rechoisir le meme fichier
                            }}
                          />
                          <span className="pub-drop-icon" aria-hidden>
                            {file ? <Check size={20} /> : <Upload size={20} />}
                          </span>
                          <span className="min-w-0">
                            <span className="block break-words font-semibold">
                              {file ? file.name : 'Choisir un fichier audio ou vidéo'}
                            </span>
                            <span id="pub-file-help" className="mt-0.5 block text-sm text-[rgba(20,32,28,0.7)]">
                              {file
                                ? `${formatSize(file.size)}. Touche ici pour en changer.`
                                : 'MP3, WAV, M4A, OGG, MP4 ou WEBM, 200 Mo maximum.'}
                            </span>
                          </span>
                        </label>
                        {fileError && (
                          <p role="alert" className="mt-2 text-sm text-[#a32d2d]">
                            {fileError}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}

                <Field
                  label="Titre"
                  value={title}
                  onChange={setTitle}
                  placeholder={TITLE_HINT[kind]}
                  maxLength={255}
                  required
                />

                <div className={isEvent ? '' : 'grid gap-5 sm:grid-cols-2'}>
                  {!isEvent && (
                    <Field
                      label="Style (facultatif)"
                      value={style}
                      onChange={setStyle}
                      placeholder={kind === 'music' ? 'Ex. Gospel, rumba' : 'Ex. Engagé, spirituel'}
                      maxLength={255}
                    />
                  )}
                  <Field
                    label={isEvent ? 'Ville' : 'Ville (facultatif)'}
                    value={city}
                    onChange={setCity}
                    placeholder="Ex. Kinshasa"
                    maxLength={255}
                    required={isEvent}
                  />
                </div>

                <div>
                  <button type="submit" className="home-btn-forest pub-submit">
                    {sending
                      ? progress !== null && progress < 100
                        ? `Envoi du fichier, ${progress} %`
                        : 'Publication…'
                      : isEvent
                        ? "Annoncer l'événement"
                        : 'Publier'}
                  </button>
                  {progress !== null && (
                    <>
                      <div
                        className="pub-progress"
                        role="progressbar"
                        aria-label="Envoi du fichier"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={progress}
                      >
                        <span style={{ width: `${progress}%` }} />
                      </div>
                      <p className="mt-2 text-sm text-[rgba(20,32,28,0.7)]">
                        Garde cette page ouverte jusqu&apos;à la fin de l&apos;envoi.
                      </p>
                    </>
                  )}
                  {error && (
                    <p role="alert" className="mt-4 text-[15px] text-[#a32d2d]">
                      {error}
                    </p>
                  )}
                </div>
              </fieldset>
            </form>

            <aside className="pub-preview" aria-label="Aperçu">
              <h2 className="mb-4 text-[15px] font-medium text-[rgba(20,32,28,0.7)]">
                {isEvent ? 'Dans le calendrier' : "Sur la page d'accueil"}
              </h2>
              <PublishPreview
                kind={kind}
                title={title}
                style={style}
                author={session?.fullName ?? ''}
                text={source === 'file' ? text : ''}
                date={date}
                place={
                  eventKind === 'in_person'
                    ? [venueAddress.trim(), city.trim()].filter(Boolean).join(', ')
                    : ''
                }
                onSite={eventKind === 'in_person'}
              />
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

function Choice<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
}: {
  legend: ReactNode;
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: { key: T; label: string }[];
}) {
  return (
    <fieldset>
      <legend className="publish-field-label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.key} className="pub-chip">
            <input
              type="radio"
              name={name}
              checked={value === option.key}
              onChange={() => onChange(option.key)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Field({
  label,
  help,
  value,
  onChange,
  ...input
}: {
  label: string;
  help?: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  min?: string;
  maxLength?: number;
}) {
  return (
    <label className="publish-field">
      <span className="publish-field-label">{label}</span>
      <input
        {...input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="publish-input"
      />
      {help && <span className="mt-1.5 block text-sm text-[rgba(20,32,28,0.7)]">{help}</span>}
    </label>
  );
}
