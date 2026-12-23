const DATABASE = 'amani-device-photos';
const STORE = 'avatars';
export const AVATAR_CHANGED = 'amani-local-avatar-changed';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('Le stockage des photos est indisponible sur cet appareil.'));
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(new Error('Impossible d’accéder aux photos de cet appareil.'));
    request.onblocked = () => reject(new Error('Ferme les autres onglets Amani, puis réessaie.'));
  });
}

export async function readLocalAvatar(userId: string): Promise<Blob | null | undefined> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(userId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Impossible de lire la photo enregistrée.'));
    });
  } finally { db.close(); }
}

export async function saveLocalAvatar(userId: string, photo: Blob | null): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).put(photo, userId);
      transaction.oncomplete = () => resolve();
      transaction.onabort = transaction.onerror = () => reject(new Error(
        'Impossible d’enregistrer la photo. Vérifie l’espace disponible et les réglages du navigateur.',
      ));
    });
  } finally { db.close(); }
  window.dispatchEvent(new CustomEvent(AVATAR_CHANGED, { detail: userId }));
}

/** Miniature locale. Ne modifie jamais le fichier original et ne transmet aucune image. */
export async function prepareAvatar(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choisis une photo au format JPEG, PNG ou WebP.');
  }
  if (file.size > 15 * 1024 * 1024) throw new Error('La photo doit peser moins de 15 Mo.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { throw new Error('Cette photo ne peut pas être ouverte. Choisis une autre image.'); }
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40000000) {
      throw new Error('Cette photo est trop grande. Choisis une image de moins de 40 mégapixels.');
    }
    const side = Math.min(512, image.naturalWidth, image.naturalHeight);
    const crop = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = side;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Cet appareil ne permet pas de préparer la photo.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, side, side);
    context.drawImage(image, (image.naturalWidth - crop) / 2, (image.naturalHeight - crop) / 2, crop, crop, 0, 0, side, side);
    return await new Promise((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error('Impossible de préparer la photo.')),
      'image/jpeg', 0.85,
    ));
  } finally { URL.revokeObjectURL(url); }
}
