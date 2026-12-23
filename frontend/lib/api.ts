const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export type WorkType = 'music' | 'slam' | 'poem';
export type UserRole = 'visitor' | 'artist' | 'admin';
export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'blocked';
export type WorkSourceType = 'file' | 'link' | 'text';
export type ModerationStatus = 'published' | 'flagged' | 'removed';

export interface Work {
  id: string;
  type: WorkType;
  title: string;
  style?: string;
  city?: string;
  sourceType?: WorkSourceType;
  fileUrl?: string | null;
  externalUrl?: string | null;
  textContent?: string | null;
  durationSeconds?: number;
  playCount: number;
  isFeatured?: boolean;
  moderationStatus?: ModerationStatus;
  createdAt?: string;
  artist: {
    id: string;
    fullName: string;
    city?: string;
    verificationStatus?: VerificationStatus;
  };
}

export interface EventItem {
  id: string;
  title: string;
  kind: 'online_live' | 'in_person';
  city: string;
  startsAt: string;
  venueAddress?: string | null;
  isLiveNow: boolean;
  organizer: { id?: string; fullName: string };
}

export interface UserProfile {
  id: string;
  phone?: string | null;
  email?: string | null;
  fullName: string;
  role: UserRole;
  city?: string;
  discipline?: string;
  bio?: string;
  avatarUrl?: string;
  verificationStatus: VerificationStatus;
  verificationReference?: string;
  works?: Array<{
    id: string;
    type: WorkType;
    title: string;
    style?: string;
    city?: string;
    sourceType?: WorkSourceType;
    fileUrl?: string | null;
    externalUrl?: string | null;
    textContent?: string | null;
    durationSeconds?: number;
    playCount: number;
    isFeatured?: boolean;
    moderationStatus?: ModerationStatus;
  }>;
  createdAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    fullName: string;
    role: UserRole;
    verificationStatus: VerificationStatus;
  };
}

/** `required: false` : aucun fournisseur SMS configure, l'inscription se fait sans code. */
export type PhoneCodeResponse =
  | { required: false }
  | { required: true; phone: string; expiresInSeconds: number; resendInSeconds: number };

export type ActivityType =
  | 'artist_registered'
  | 'artist_verified'
  | 'artist_rejected'
  | 'artist_blocked'
  | 'artist_unblocked'
  | 'work_published'
  | 'work_featured'
  | 'work_unfeatured'
  | 'work_removed'
  | 'work_restored'
  | 'password_reset_requested'
  | 'password_reset_link';

export interface ActivityLog {
  id: string;
  type: ActivityType;
  message: string;
  actorId?: string | null;
  actorLabel?: string | null;
  subjectUserId?: string | null;
  subjectLabel?: string | null;
  meta?: Record<string, unknown> | null;
  createdAt: string;
}

export interface ActivityListResult {
  items: ActivityLog[];
  total: number;
  page: number;
  pageSize: number;
}

async function parseError(res: Response, path: string) {
  let detail = '';
  try {
    const body = await res.json();
    detail = body?.message
      ? Array.isArray(body.message)
        ? body.message.join(', ')
        : String(body.message)
      : '';
  } catch {
    /* ignore */
  }
  throw new Error(detail || `Erreur API ${res.status} sur ${path}`);
}

export async function apiGet<T>(path: string, token?: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    cache: 'no-store',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) await parseError(res, path);
  return res.json();
}

export async function apiPost<T>(path: string, body: unknown, token?: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) await parseError(res, path);
  return res.json();
}

/** Upload multipart (fichier audio/video), avec progression de 0 a 100. */
export function apiUpload<T>(
  path: string,
  file: File,
  token: string,
  onProgress?: (percent: number) => void,
): Promise<T> {
  // fetch ne donne pas la progression d'un envoi : XMLHttpRequest, oui.
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}${path}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      const res = new Response(xhr.responseText, { status: xhr.status });
      if (res.ok) res.json().then(resolve, reject);
      else parseError(res, path).catch(reject);
    };
    xhr.onerror = () => reject(new Error("L'envoi a été coupé. Vérifie ta connexion et réessaie."));
    xhr.send(form);
  });
}

export async function apiPatch<T>(path: string, body: unknown, token?: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) await parseError(res, path);
  return res.json();
}
