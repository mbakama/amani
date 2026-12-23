'use client';

import { useId, useRef, useState } from 'react';
import ArtistAvatar from '../ArtistAvatar';
import { prepareAvatar, saveLocalAvatar } from '../../lib/localAvatar';

export default function LocalPhotoPicker({ userId, name, fallback, disabled = false }: {
  userId: string; name: string; fallback?: string | null; disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const helpId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function update(file?: File) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await saveLocalAvatar(userId, file ? await prepareAvatar(file) : null);
      setMessage(file ? 'Photo enregistrée sur cet appareil.' : 'Photo retirée sur cet appareil.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer cette photo.');
    } finally { setBusy(false); }
  }

  return <section className="local-photo-picker" aria-label="Photo de profil" aria-busy={busy}>
    <p className="local-photo-title">Photo de profil</p>
    <div className="local-photo-controls">
      <ArtistAvatar name={name} size={64} src={fallback} localUserId={userId} />
      <div className="local-photo-buttons">
        <button type="button" className="profile-btn-secondary" disabled={busy || disabled}
          aria-describedby={helpId} onClick={() => input.current?.click()}>
          {busy ? 'Enregistrement…' : 'Choisir une photo'}
        </button>
        <button type="button" className="local-photo-remove" disabled={busy || disabled} onClick={() => void update()}>
          Retirer la photo
        </button>
      </div>
    </div>
    <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label="Sélectionner une photo de profil"
      accept="image/jpeg,image/png,image/webp" disabled={busy || disabled} onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void update(file);
      }} />
    <p id={helpId} className="local-photo-help">
      La photo est appliquée dès sa sélection. Elle reste sur cet appareil et n’est pas partagée.
      L’original reste dans ta galerie. JPEG, PNG ou WebP, jusqu’à 15 Mo.
    </p>
    {error && <p className="profile-edit-error" role="alert">{error}</p>}
    {message && <p className="profile-edit-success" role="status">{message}</p>}
  </section>;
}
