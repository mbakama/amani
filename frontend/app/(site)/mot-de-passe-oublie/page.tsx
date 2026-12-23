'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import IdentifierField from '@/components/profile/IdentifierField';
import { apiPost } from '@/lib/api';
import { getToken } from '@/lib/auth';

const AUTH_IMAGE =
  'https://images.unsplash.com/photo-1717278920189-f69e4697dcc1?auto=format&fit=crop&w=1400&q=80';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  // Present si le serveur a pu proposer un code par SMS.
  const [requestId, setRequestId] = useState('');
  const [code, setCode] = useState('');
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (getToken()) {
      router.replace('/profil/moi');
      return;
    }
    setReady(true);
  }, [router]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  function fail(err: unknown) {
    setStatus('error');
    setMessage(err instanceof Error ? err.message : 'Une erreur est survenue');
  }

  /** Sans channel, la demande part chez l'administrateur. */
  async function requestReset(channel?: 'sms') {
    setStatus('loading');
    setMessage('');
    try {
      const res = await apiPost<{ message: string; requestId?: string }>('/auth/forgot-password', {
        identifier: identifier.trim(),
        channel,
      });
      setRequestId(res.requestId ?? '');
      setCode('');
      if (res.requestId) setResendIn(60);
      setStatus('done');
      setMessage(res.message);
    } catch (err) {
      fail(err);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void requestReset('sms');
  }

  async function handleCode(e: React.FormEvent) {
    e.preventDefault();
    setStatus('loading');
    setMessage('');
    try {
      const res = await apiPost<{ token: string }>('/auth/verify-reset-code', { requestId, code });
      router.replace(`/reinitialiser-mot-de-passe?token=${encodeURIComponent(res.token)}`);
    } catch (err) {
      fail(err);
    }
  }

  if (!ready) {
    return (
      <main className="profile-page flex min-h-screen items-center justify-center">
        <p className="text-sm text-[var(--amani-forest)]">Chargement...</p>
      </main>
    );
  }

  return (
    <main className="profile-page min-h-screen w-full">
      <div className="mx-auto w-full max-w-md md:max-w-3xl lg:max-w-4xl">
        <div className="profile-auth-shell">
          <header className="profile-auth-hero">
            <picture>
              <source
                media="(min-width: 768px)"
                srcSet="https://images.unsplash.com/photo-1717278920189-f69e4697dcc1?auto=format&fit=crop&w=1800&h=820&q=80&crop=faces"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={AUTH_IMAGE} alt="" className="profile-auth-hero-img" />
            </picture>
            <div className="profile-auth-hero-scrim" />
            <div className="profile-auth-hero-copy">
              <Link
                href="/"
                className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl"
              >
                Amani
              </Link>
              <p className="mt-1.5 text-sm text-white/80">Mot de passe oublié</p>
            </div>
          </header>

          <div className="profile-fade profile-auth-panel mx-auto w-full max-w-md px-5 pb-8 pt-5 md:max-w-lg md:pt-7">
            <h1 className="font-display text-2xl font-semibold text-[var(--amani-ink)]">
              {requestId ? 'Entre ton code' : 'Réinitialiser'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--amani-forest)]/80">
              {requestId
                ? 'Tape le code à 6 chiffres reçu par SMS. Ne le donne à personne, même à Amani.'
                : 'Indique le numéro de ton compte pour choisir un nouveau mot de passe.'}
            </p>

            <form
              onSubmit={requestId ? handleCode : handleSubmit}
              className="mt-5 flex flex-col gap-3"
            >
              {requestId ? (
                <label className="block">
                  <span className="mb-1.5 block text-[11px] tracking-wide text-[var(--amani-forest)]">
                    Code reçu par SMS
                  </span>
                  <input
                    key="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    required
                    pattern="[0-9]{6}"
                    title="6 chiffres"
                    className="profile-input"
                  />
                </label>
              ) : (
                <IdentifierField value={identifier} onChange={setIdentifier} />
              )}

              <button
                type="submit"
                disabled={status === 'loading'}
                className="profile-btn-primary mt-1"
              >
                {status === 'loading' ? 'Patientez…' : requestId ? 'Valider' : 'Continuer'}
              </button>

              {message && (
                <p
                  role="status"
                  className={`text-center text-xs ${
                    status === 'error' ? 'text-[#a32d2d]' : 'text-[var(--amani-forest)]'
                  }`}
                >
                  {message}
                </p>
              )}
            </form>

            {requestId && (
              <div className="mt-5 flex flex-col items-center gap-3 text-xs font-medium text-[var(--amani-bronze)]">
                <button
                  type="button"
                  disabled={status === 'loading' || resendIn > 0}
                  onClick={() => void requestReset('sms')}
                  className="hover:underline disabled:opacity-60 disabled:hover:no-underline"
                >
                  {resendIn > 0 ? `Renvoyer le code dans ${resendIn} s` : 'Renvoyer le code'}
                </button>
                <button
                  type="button"
                  disabled={status === 'loading'}
                  onClick={() => void requestReset()}
                  className="hover:underline disabled:opacity-60"
                >
                  Pas de SMS ? Demander un lien à l&apos;administrateur
                </button>
              </div>
            )}

            <p className="mt-5 text-center text-xs text-[var(--amani-forest)]/75">
              <Link
                href="/connexion"
                className="font-medium text-[var(--amani-bronze)] hover:underline"
              >
                Retour à la connexion
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
