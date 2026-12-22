import { ConfigService } from '@nestjs/config';

// Anciennes valeurs d'exemple, publiques dans le depot : jamais acceptables.
const KNOWN_SECRETS = ['change-moi-en-production', 'dev-secret-change-me'];

/** Refuse de demarrer sans cle propre : sinon n'importe qui peut forger un token admin. */
export function getJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET')?.trim();
  if (!secret || KNOWN_SECRETS.includes(secret)) {
    throw new Error(
      'JWT_SECRET manquant ou laisse a sa valeur d\'exemple. Genere une cle avec "openssl rand -hex 32" et place-la dans backend/.env.',
    );
  }
  return secret;
}
