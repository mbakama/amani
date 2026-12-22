'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost, type ActivityListResult, type ActivityLog } from '../../../lib/api';
import { getToken } from '../../../lib/auth';
import { formatPhone } from '../../../lib/phone';
import { formatRelativeWhen } from '../../../lib/relativeTime';

type ResetLink = {
  path: string;
  user: {
    id: string;
    fullName: string;
    role: 'visitor' | 'artist';
    city?: string | null;
    phone?: string | null;
    email?: string | null;
  };
};

type Target = { identifier: string } | { userId: string };

export default function AdminPasswordsPage() {
  const [identifier, setIdentifier] = useState('');
  const [requests, setRequests] = useState<ActivityLog[]>([]);
  const [result, setResult] = useState<ResetLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const loadRequests = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    try {
      const res = await apiGet<ActivityListResult>(
        '/activity/admin?type=password_reset_requested&pageSize=10',
        token,
      );
      setRequests(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chargement impossible');
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function createLink(target: Target) {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    setError('');
    setCopied(false);
    setResult(null);
    try {
      setResult(await apiPost<ResetLink>('/auth/admin/reset-link', target, token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création du lien impossible');
    } finally {
      setBusy(false);
    }
  }

  const url = result ? `${window.location.origin}${result.path}` : '';
  const text = result
    ? `Bonjour ${result.user.fullName}, voici ton lien pour choisir un nouveau mot de passe Amani (valable 1 h, ne le partage pas) : ${url}`
    : '';

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setError('Copie impossible : sélectionne le lien ci-dessous.');
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="admin-dash-head">
        <div>
          <h1 className="admin-h1">Mots de passe</h1>
          <p className="admin-muted">
            Crée un lien pour une personne qui a oublié son mot de passe. Il est valable 1 h et
            remplace le précédent.
          </p>
        </div>
      </header>

      <section className="admin-card">
        <form
          className="admin-form"
          onSubmit={(e) => {
            e.preventDefault();
            void createLink({ identifier });
          }}
        >
          <label className="admin-field">
            <span>Numéro de téléphone ou email du compte</span>
            <input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Ex. 0812 345 678"
              required
            />
          </label>
          <div className="admin-actions">
            <button type="submit" disabled={busy} className="admin-btn admin-btn-primary">
              {busy ? 'Création…' : 'Créer le lien'}
            </button>
          </div>
        </form>
        {error && <p className="admin-error mt-3">{error}</p>}
      </section>

      {result && (
        <section className="admin-card" aria-live="polite">
          <p className="admin-strong">{result.user.fullName}</p>
          <p className="admin-muted">
            {[
              result.user.role === 'artist' ? 'Artiste' : 'Visiteur',
              result.user.city,
              formatPhone(result.user.phone) || result.user.email,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="mt-3 text-sm">
            {result.user.phone
              ? 'Envoie le lien au numéro du compte, même si la demande vient d’un autre numéro.'
              : 'Ce compte n’a pas de numéro : vérifie l’identité de la personne avant d’envoyer le lien.'}
          </p>
          <div className="admin-actions mt-3">
            {result.user.phone && (
              <a
                href={`https://wa.me/${result.user.phone.slice(1)}?text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="admin-btn admin-btn-primary"
              >
                Ouvrir WhatsApp
              </a>
            )}
            <button type="button" onClick={() => void copy()} className="admin-btn">
              {copied ? 'Copié' : 'Copier le message'}
            </button>
          </div>
          <p className="admin-muted mt-3 break-all">{url}</p>
        </section>
      )}

      <section className="admin-card">
        <h2 className="admin-dash-card-title">Demandes récentes</h2>
        {requests.length === 0 ? (
          <p className="admin-muted mt-2">Aucune demande.</p>
        ) : (
          <ul className="mt-2 flex flex-col">
            {requests.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE8E2] py-3 first:border-t-0"
              >
                <div>
                  <p className="admin-strong">{r.subjectLabel}</p>
                  <p className="admin-muted">{formatRelativeWhen(r.createdAt)}</p>
                </div>
                <button
                  type="button"
                  disabled={busy || !r.subjectUserId}
                  onClick={() => r.subjectUserId && void createLink({ userId: r.subjectUserId })}
                  className="admin-btn admin-btn-sm"
                >
                  Créer le lien
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
