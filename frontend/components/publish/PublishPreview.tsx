import { Play } from '@primeicons/react';
import ArtistAvatar from '../ArtistAvatar';
import type { PublishKind } from './KindPicker';

const KIND_LABEL: Record<PublishKind, string> = {
  music: 'single',
  slam: 'slam',
  poem: 'poème',
  event: 'événement',
};

/** Apercu fidele aux cartes de l'accueil et du calendrier. */
export default function PublishPreview({
  kind,
  title,
  style,
  author,
  text,
  date,
  place,
  onSite,
}: {
  kind: PublishKind;
  title: string;
  style: string;
  author: string;
  text: string;
  date: Date | null;
  place: string;
  onSite: boolean;
}) {
  const name = title.trim() || 'Ton titre';
  const titleClass = title.trim() ? '' : 'text-[rgba(20,32,28,0.45)]';

  if (kind === 'event') {
    return (
      <div className="flex items-center gap-5">
        <span className={`ev-node pub-node flex-shrink-0 ${onSite ? 'is-place' : ''}`}>
          <span className="font-display text-[1.75rem] font-semibold leading-none">
            {date ? date.getDate() : '?'}
          </span>
          {date && (
            <span className="mt-0.5 text-[13px] leading-none">
              {date.toLocaleDateString('fr-FR', { month: 'short' })}
            </span>
          )}
        </span>
        <div className="min-w-0">
          <p className={`break-words font-display text-xl font-semibold leading-snug ${titleClass}`}>{name}</p>
          <p className="mt-1 text-[15px] text-[rgba(20,32,28,0.7)]">
            {place || (onSite ? 'Lieu à préciser' : 'En ligne')}, avec {author}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="home-work flex items-center gap-4 border border-[#EAE8E2] bg-white py-3 pl-3 pr-4">
        <ArtistAvatar name={author} size={52} />
        <div className="min-w-0 flex-1">
          <p className={`truncate font-semibold ${titleClass}`}>{name}</p>
          <p className="mt-0.5 truncate text-[13px] text-[rgba(20,32,28,0.65)]">
            {author}, {(style.trim() || KIND_LABEL[kind]).toLowerCase()}
          </p>
        </div>
        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-[var(--amani-mist)] text-[var(--amani-forest)]">
          <Play size={15} />
        </span>
      </div>
      {kind === 'poem' && text.trim() && (
        <p className="mt-5 line-clamp-6 whitespace-pre-line px-3 font-display text-lg leading-relaxed text-[rgba(20,32,28,0.85)]">
          {text.trim()}
        </p>
      )}
    </>
  );
}
