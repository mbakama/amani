import { ConfigService } from '@nestjs/config';

export function localUploadName(value: string, config: ConfigService): string | null {
  try {
    const url = new URL(value);
    const publicUrl = new URL(config.get<string>('API_PUBLIC_URL') ||
      `http://localhost:${config.get<string>('PORT') || 3001}`);
    const isLocal = url.origin === publicUrl.origin ||
      (['localhost', '127.0.0.1'].includes(url.hostname) &&
       url.port === (config.get<string>('PORT') || '3001'));
    if (!isLocal || url.search || url.hash) return null;
    const match = /^\/uploads\/([a-f0-9-]{36}\.(?:mp3|wav|mp4|m4a|ogg|webm))$/.exec(url.pathname);
    return match?.[1] || null;
  } catch {
    return null;
  }
}
