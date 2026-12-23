'use client';

import { useEffect, useState } from 'react';
import { formatPhone } from '../../lib/phone';

/** Saisie du code recu par SMS. `resendAt` : instant (ms) a partir duquel on peut renvoyer. */
export default function PhoneCodeStep({
  phone,
  submitLabel,
  resendAt,
  loading,
  error,
  onSubmit,
  onResend,
  onBack,
}: {
  phone: string;
  submitLabel: string;
  resendAt: number;
  loading: boolean;
  error: string;
  onSubmit: (code: string) => void;
  onResend: () => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(code);
      }}
      className="flex flex-col gap-3"
    >
      <p className="text-sm text-[var(--amani-forest)]">
        Un code à 6 chiffres a été envoyé par SMS au <strong>{formatPhone(phone)}</strong>. Il est
        valable 10 minutes.
      </p>
      <label className="block">
        <span className="mb-1.5 block text-[11px] tracking-wide text-[var(--amani-forest)]">
          Code reçu par SMS
        </span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          pattern="\d{6}"
          title="6 chiffres"
          required
          className="profile-input"
        />
      </label>

      <button type="submit" disabled={loading} className="profile-btn-primary mt-1">
        {loading ? 'Patientez…' : submitLabel}
      </button>
      {error && (
        <p role="alert" className="text-center text-xs text-[#a32d2d]">
          {error}
        </p>
      )}

      <div className="flex justify-between gap-3 text-xs font-medium text-[var(--amani-bronze)]">
        <button type="button" onClick={onBack} disabled={loading} className="py-2 hover:underline">
          Modifier mes informations
        </button>
        <button
          type="button"
          onClick={() => {
            setCode('');
            onResend();
          }}
          disabled={loading || wait > 0}
          className="py-2 hover:underline disabled:opacity-60 disabled:hover:no-underline"
        >
          {wait > 0 ? `Renvoyer dans ${wait} s` : 'Renvoyer le code'}
        </button>
      </div>
    </form>
  );
}
