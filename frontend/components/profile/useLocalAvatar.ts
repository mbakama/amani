'use client';

import { useEffect, useState } from 'react';
import { AVATAR_CHANGED, readLocalAvatar } from '../../lib/localAvatar';

export function useLocalAvatar(userId?: string, fallback?: string | null) {
  const [photo, setPhoto] = useState<{ userId: string; url: string | null }>();
  useEffect(() => {
    if (!userId) return;
    let active = true;
    let currentUrl: string | undefined;
    let generation = 0;
    async function load() {
      const version = ++generation;
      try {
        const blob = await readLocalAvatar(userId!);
        if (!active || version !== generation) return;
        const nextUrl = blob instanceof Blob ? URL.createObjectURL(blob) : undefined;
        setPhoto(blob === undefined ? undefined : { userId: userId!, url: nextUrl || null });
        if (currentUrl) URL.revokeObjectURL(currentUrl);
        currentUrl = nextUrl;
      } catch { /* La photo distante ou les initiales restent disponibles. */ }
    }
    const onChange = (event: Event) => {
      if ((event as CustomEvent<string>).detail === userId) void load();
    };
    void load();
    window.addEventListener(AVATAR_CHANGED, onChange);
    return () => {
      active = false;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
      window.removeEventListener(AVATAR_CHANGED, onChange);
    };
  }, [userId]);
  return photo && photo.userId === userId ? photo.url : fallback;
}
