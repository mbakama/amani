'use client';

import { useState } from 'react';

/** Telephone par defaut ; l'email reste possible pour les comptes qui en ont un. */
export default function IdentifierField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [byEmail, setByEmail] = useState(false);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label
          htmlFor="identifier"
          className="text-[11px] tracking-wide text-[var(--amani-forest)]"
        >
          {byEmail ? 'Email' : 'Numéro de téléphone'}
        </label>
        <button
          type="button"
          onClick={() => {
            setByEmail(!byEmail);
            onChange('');
          }}
          className="text-[11px] font-medium text-[var(--amani-bronze)] hover:underline"
        >
          {byEmail ? 'Utiliser mon numéro' : 'Utiliser mon email'}
        </button>
      </div>
      <input
        id="identifier"
        type={byEmail ? 'email' : 'tel'}
        autoComplete="username"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={byEmail ? 'toi@email.com' : 'Ex. 0812 345 678'}
        required
        className="profile-input"
      />
    </div>
  );
}
