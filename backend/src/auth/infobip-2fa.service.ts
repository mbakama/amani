import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const TIMEOUT_MS = 10_000;

/**
 * Client de l'API 2FA d'Infobip : Infobip genere le code, l'envoie et le verifie.
 * Doc : https://www.infobip.com/docs/api/platform/2fa
 */
@Injectable()
export class Infobip2faService {
  constructor(private config: ConfigService) {}

  isConfigured(): boolean {
    return ['INFOBIP_BASE_URL', 'INFOBIP_API_KEY', 'INFOBIP_2FA_APP_ID', 'INFOBIP_2FA_MESSAGE_ID']
      .every((name) => Boolean(this.value(name)));
  }

  /** Envoie un code par SMS et retourne le pinId, a garder cote serveur. */
  async sendPin(phone: string): Promise<string> {
    // ncNeeded=false : pas de Number Lookup avant l'envoi.
    const { status, body } = await this.post('/2fa/2/pin?ncNeeded=false', {
      applicationId: this.value('INFOBIP_2FA_APP_ID'),
      messageId: this.value('INFOBIP_2FA_MESSAGE_ID'),
      to: phone.replace(/^\+/, ''),
    });
    if (status !== 200 || !body?.pinId || body.smsStatus === 'MESSAGE_NOT_SENT') {
      throw new Error(`Infobip : envoi refuse (${this.reason(status, body)})`);
    }
    return body.pinId;
  }

  async verifyPin(pinId: string, pin: string): Promise<boolean> {
    const { status, body } = await this.post(`/2fa/2/pin/${encodeURIComponent(pinId)}/verify`, { pin });
    if (status === 200) return body?.verified === true;
    if (status === 400 || status === 404) return false;
    throw new Error(`Infobip : verification impossible (${this.reason(status, body)})`);
  }

  private async post(path: string, payload: unknown) {
    const res = await fetch(`${this.baseUrl()}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `App ${this.value('INFOBIP_API_KEY')}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: any = await res.json().catch(() => null);
    return { status: res.status, body };
  }

  /** Accepte « xxxxx.api.infobip.com » avec ou sans https://. */
  private baseUrl(): string {
    return `https://${this.value('INFOBIP_BASE_URL').replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  private value(name: string): string {
    return (this.config.get<string>(name) || '').trim();
  }

  private reason(status: number, body: any): string {
    return body?.requestError?.serviceException?.messageId || body?.smsStatus || `HTTP ${status}`;
  }
}
