import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import * as crypto from 'crypto';
import { Infobip2faService } from './infobip-2fa.service';

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_DELAY_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_SENDS_PER_DAY = 3;
const MAX_ATTEMPTS = 5;
const MAX_REQUESTS = 10_000;
// Duree minimale d'une verification : un compte inconnu ne repond pas plus vite.
const MIN_VERIFY_MS = 800;

type Challenge = {
  userId: string | null;
  pinId: Promise<string | null>;
  attempts: number;
  sentAt: number;
  expires: number;
};

/**
 * Relie une demande (requestId, connu du navigateur) au code envoye (pinId, jamais expose).
 * En memoire, comme AuthRateLimitGuard : un redemarrage oblige a redemander un code.
 */
@Injectable()
export class PasswordResetSmsService {
  private readonly logger = new Logger(PasswordResetSmsService.name);
  private readonly requests = new Map<string, Challenge>();
  private readonly lastByUser = new Map<string, Challenge>();
  private readonly sends = new Map<string, number[]>();

  constructor(private infobip: Infobip2faService) {}

  isConfigured() {
    return this.infobip.isConfigured();
  }

  /**
   * Repond sans attendre l'envoi, que le compte existe ou non (anti-enumeration).
   * onFailure est appele si aucun SMS n'a pu partir, pour prevenir l'admin.
   */
  start(user: { id: string; phone: string | null } | null, onFailure: () => Promise<void>): string {
    const now = Date.now();
    this.purge(now);
    if (this.requests.size >= MAX_REQUESTS) {
      throw new ServiceUnavailableException('Trop de demandes en cours. Reessaie plus tard.');
    }

    let challenge: Challenge = {
      userId: user?.id ?? null,
      pinId: Promise.resolve(null),
      attempts: 0,
      sentAt: now,
      expires: now + CODE_TTL_MS,
    };

    if (user) {
      const last = this.lastByUser.get(user.id);
      const sent = this.sends.get(user.id) ?? [];
      if (last && now - last.sentAt < RESEND_DELAY_MS) {
        challenge = last; // un code vient de partir : on le reutilise
      } else if (!user.phone || sent.length >= MAX_SENDS_PER_DAY) {
        this.notify(onFailure);
      } else {
        this.sends.set(user.id, [...sent, now]);
        challenge.pinId = this.infobip.sendPin(user.phone).catch((err) => {
          this.logger.error(err instanceof Error ? err.message : 'Envoi SMS impossible');
          this.lastByUser.delete(user.id);
          this.notify(onFailure);
          return null;
        });
        this.lastByUser.set(user.id, challenge);
      }
    }

    const requestId = crypto.randomBytes(32).toString('hex');
    this.requests.set(requestId, challenge);
    return requestId;
  }

  /** Retourne l'id du compte si le code est bon. Un code ne sert qu'une fois. */
  async verify(requestId: string, code: string): Promise<string> {
    const [userId] = await Promise.all([
      this.check(requestId, code),
      new Promise((resolve) => setTimeout(resolve, MIN_VERIFY_MS)),
    ]);
    if (!userId) throw new BadRequestException('Code incorrect ou expire.');
    return userId;
  }

  private async check(requestId: string, code: string): Promise<string | null> {
    const challenge = this.requests.get(requestId);
    if (!challenge || challenge.expires <= Date.now() || challenge.attempts >= MAX_ATTEMPTS) return null;
    challenge.attempts++;
    const pinId = await challenge.pinId;
    if (!pinId || !challenge.userId) return null;

    let verified: boolean;
    try {
      verified = await this.infobip.verifyPin(pinId, code);
    } catch (err) {
      challenge.attempts--;
      this.logger.error(err instanceof Error ? err.message : 'Verification SMS impossible');
      throw new ServiceUnavailableException('Verification indisponible. Reessaie dans un instant.');
    }
    // expires remis a 0 au premier succes : un second appel simultane est refuse.
    if (!verified || challenge.expires <= Date.now()) return null;
    challenge.expires = 0;
    this.lastByUser.delete(challenge.userId);
    return challenge.userId;
  }

  private notify(onFailure: () => Promise<void>) {
    onFailure().catch(() => this.logger.error("La demande n'a pas pu etre signalee a l'admin."));
  }

  private purge(now: number) {
    for (const [id, c] of this.requests) if (c.expires <= now) this.requests.delete(id);
    for (const [id, c] of this.lastByUser) if (c.expires <= now) this.lastByUser.delete(id);
    for (const [id, times] of this.sends) {
      const recent = times.filter((t) => now - t < DAY_MS);
      if (recent.length) this.sends.set(id, recent);
      else this.sends.delete(id);
    }
  }
}
