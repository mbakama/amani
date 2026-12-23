// Memes regles que l'API (backend/src/works/works.controller.ts), verifiees avant l'envoi.
const EXTENSIONS = ['mp3', 'wav', 'mp4', 'm4a', 'ogg', 'webm'];
const MAX_BYTES = 200 * 1024 * 1024;

export function formatSize(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${mb.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
}

/** Message d'erreur, ou chaine vide si le fichier convient. */
export function checkMediaFile(file: File): string {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!EXTENSIONS.includes(extension)) {
    return 'Ce format ne passe pas. Choisis un fichier MP3, WAV, M4A, OGG, MP4 ou WEBM.';
  }
  if (file.size > MAX_BYTES) {
    return `Ce fichier pèse ${formatSize(file.size)}. La limite est de 200 Mo.`;
  }
  return '';
}

/** Duree en secondes, ou undefined si le navigateur ne sait pas la lire. */
export function readDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const media = document.createElement('video');
    const finish = (seconds?: number) => {
      window.clearTimeout(timer);
      media.onloadedmetadata = null;
      media.onerror = null;
      media.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(seconds && Number.isFinite(seconds) ? Math.max(1, Math.round(seconds)) : undefined);
    };
    const timer = window.setTimeout(() => finish(), 4000);
    media.preload = 'metadata';
    media.onloadedmetadata = () => finish(media.duration);
    media.onerror = () => finish();
    media.src = url;
  });
}
