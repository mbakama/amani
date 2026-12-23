import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const SMS_SENDER = Symbol('SMS_SENDER');

/**
 * A implementer pour brancher un fournisseur (SMS ou WhatsApp).
 * `to` est au format E.164. Doit lever une erreur si l'envoi echoue, et borner son delai d'attente.
 */
export interface SmsSender {
  send(to: string, text: string): Promise<void>;
}

/** Developpement seulement : aucun SMS, le message (donc le code) est ecrit dans les logs. */
export class LogSmsSender implements SmsSender {
  private readonly logger = new Logger('SMS');

  async send(to: string, text: string) {
    this.logger.warn(`[non envoye] ${to} : ${text}`);
  }
}

/** Choix du fournisseur par SMS_PROVIDER. `null` : aucun, inscription sans verification du numero. */
export function createSmsSender(config: ConfigService): SmsSender | null {
  const provider = config.get<string>('SMS_PROVIDER')?.trim() || '';
  switch (provider) {
    case '':
      new Logger('SMS').warn('SMS_PROVIDER vide : les numeros ne sont pas verifies a l\'inscription.');
      return null;
    case 'log':
      if (config.get<string>('NODE_ENV') === 'production') {
        throw new Error('SMS_PROVIDER=log ecrit les codes dans les logs : interdit en production.');
      }
      return new LogSmsSender();
    // Ajouter ici le vrai fournisseur.
    default:
      throw new Error(`SMS_PROVIDER inconnu : ${provider}`);
  }
}
