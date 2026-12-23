'use client';

import { useState } from 'react';
import { apiPost, type PhoneCodeResponse } from '../../lib/api';

interface SentCode {
  input: string;
  phone: string;
  resendAt: number;
  expiresAt: number;
}

/** Demande de code SMS et affichage de l'etape de saisie (inscription, changement de numero). */
export function usePhoneCode(path: string) {
  const [sent, setSent] = useState<SentCode | null>(null);
  const [open, setOpen] = useState(false);

  async function send(input: string, token?: string): Promise<boolean> {
    const res = await apiPost<PhoneCodeResponse>(path, { phone: input }, token);
    if (!res.required) return false;
    setSent({
      input,
      phone: res.phone,
      resendAt: Date.now() + res.resendInSeconds * 1000,
      expiresAt: Date.now() + res.expiresInSeconds * 1000,
    });
    setOpen(true);
    return true;
  }

  return {
    /** Code en attente de saisie, sinon null. */
    pending: open ? sent : null,
    /** Renvoie false si aucun code n'est demande. */
    async request(input: string, token?: string): Promise<boolean> {
      // Retour au formulaire sans changer de numero : le code deja envoye reste valable.
      if (sent?.input === input && Date.now() < sent.expiresAt) {
        setOpen(true);
        return true;
      }
      return send(input, token);
    },
    resend: send,
    back: () => setOpen(false),
    /** Le code a servi : il ne doit plus etre propose. */
    done: () => {
      setSent(null);
      setOpen(false);
    },
  };
}
