import { ConfigService } from '@nestjs/config';

export function getJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret?.trim() || ['dev-secret-change-me', 'change-moi-en-production'].includes(secret)) {
    throw new Error('JWT_SECRET doit etre un secret unique configure explicitement.');
  }
  if (config.get<string>('NODE_ENV') === 'production' && secret.length < 32) {
    throw new Error('JWT_SECRET doit contenir au moins 32 caracteres en production.');
  }
  return secret;
}

export function corsOrigins(env: Record<string, string | undefined>): string[] {
  const raw = env.CORS_ORIGINS || env.FRONTEND_URL ||
    (env.NODE_ENV === 'production' ? '' : 'http://localhost:3000,http://127.0.0.1:3000');
  const origins = raw.split(',').map(value => value.trim()).filter(Boolean);
  if (!origins.length) throw new Error('FRONTEND_URL ou CORS_ORIGINS est requis.');
  return origins.map(value => {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== value) {
      throw new Error('CORS_ORIGINS doit contenir des origines HTTP(S) sans chemin.');
    }
    if (env.NODE_ENV === 'production' && url.protocol !== 'https:') {
      throw new Error('Les origines de production doivent utiliser HTTPS.');
    }
    return url.origin;
  });
}

export function databaseSynchronize(env: Record<string, string | undefined>): boolean {
  if (env.NODE_ENV === 'production') return false;
  return env.DATABASE_SYNCHRONIZE === 'true';
}
