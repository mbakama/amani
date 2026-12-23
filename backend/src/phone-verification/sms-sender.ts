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

/**
 * SMS_EXPOSE_CODE=true : l'API renvoie le code dans sa reponse, pour tester sans SMS.
 * Quiconque appelle l'API peut alors valider n'importe quel numero : jamais en production,
 * ni avec un vrai fournisseur.
 */
export function exposesCode(config: ConfigService): boolean {
  const value = config.get<string>('SMS_EXPOSE_CODE')?.trim() || 'false';
  if (value === 'false') return false;
  if (value !== 'true') throw new Error('SMS_EXPOSE_CODE doit valoir true ou false.');
  if (config.get<string>('NODE_ENV') === 'production') {
    throw new Error('SMS_EXPOSE_CODE=true montre les codes a tous : interdit en production.');
  }
  if (config.get<string>('SMS_PROVIDER')?.trim() !== 'log') {
    throw new Error('SMS_EXPOSE_CODE=true ne fonctionne qu\'avec SMS_PROVIDER=log.');
  }
  new Logger('SMS').warn('SMS_EXPOSE_CODE=true : les codes sont renvoyes par l\'API. Tests seulement.');
  return true;
}
