'use client';

import Link from 'next/link';
import { Pause, Play } from '@primeicons/react';
import ArtistAvatar from '../ArtistAvatar';
import { usePlayer } from '../player/PlayerProvider';
import type { Work } from '../../lib/api';
import { getMediaUrl, hasPlayableMedia, isExternalPlatform } from '../../lib/media';

const TYPE_LABEL: Record<Work['type'], string> = {
  music: 'Single',
  slam: 'Slam',
  poem: 'Poème',
};

function formatDuration(seconds?: number) {
  if (!seconds) return '';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function HomeWorkCard({ work }: { work: Work }) {
  const { current, isPlaying, toggle } = usePlayer();
  const active = current?.id === work.id;
  const playing = active && isPlaying;
  const playable = hasPlayableMedia(work);
  const url = getMediaUrl(work);
  const external = url ? isExternalPlatform(url) : false;

  return (
    <article
      className={`flex items-center gap-2.5 home-work border bg-white py-2.5 pl-2.5 pr-3 transition sm:gap-4 sm:py-3 sm:pl-3 sm:pr-4 ${
        active
          ? 'border-[rgba(30,77,61,0.22)] shadow-[0_6px_18px_rgba(30,77,61,0.08)]'
          : 'border-[#EAE8E2] shadow-[0_2px_10px_rgba(20,32,28,0.03)]'
      }`}
    >
      <Link
        href={`/profil/${work.artist.id}`}
        className="flex-shrink-0 rounded-full"
        aria-label={work.artist.fullName}
      >
        <ArtistAvatar name={work.artist.fullName} size={52} />
      </Link>

      <button
        type="button"
        onClick={() => playable && void toggle(work)}
        disabled={!playable}
        className="min-w-0 flex-1 text-left disabled:cursor-default"
      >
        <p className="truncate text-[15px] font-semibold text-[var(--amani-ink)] sm:text-base">
          {work.title}
        </p>
        <p className="mt-0.5 truncate text-[13px] text-[rgba(20,32,28,0.65)]">
          {work.artist.fullName}, {(work.style || TYPE_LABEL[work.type]).toLowerCase()}
          {external ? ' (lien externe)' : ''}
        </p>
      </button>

      <span className="flex-shrink-0 text-[13px] tabular-nums text-[rgba(20,32,28,0.6)]">
        {formatDuration(work.durationSeconds)}
      </span>

      <button
        type="button"
        aria-label={playing ? 'Pause' : work.type === 'poem' ? 'Lire' : 'Écouter'}
        disabled={!playable}
        onClick={() => playable && void toggle(work)}
        className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full transition disabled:hidden ${
          playing || active
            ? 'bg-[var(--amani-forest)] text-white shadow-[0_4px_12px_rgba(30,77,61,0.28)]'
            : 'bg-[var(--amani-mist)] text-[var(--amani-forest)] hover:bg-[#d3dfd7]'
        }`}
      >
        {playing ? <Pause size={15} /> : <Play size={15} />}
      </button>
    </article>
  );
}
