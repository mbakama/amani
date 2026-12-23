import Link from 'next/link';
import ArtistAvatar from '../ArtistAvatar';

export type ArtistCard = { id: string; fullName: string; hint: string };

const AVATAR = 84;
const SWING = 26; // amplitude de la courbe, en px
const TRACK = AVATAR + SWING * 2;

const offsetAt = (i: number) => Math.round(SWING * (1 + Math.sin(i * 1.15 - 0.6)));

/** Courbe lisse passant par le centre de chaque portrait (x : 100 par colonne, y : px). */
function trackPath(count: number) {
  const point = (i: number) => ({ x: i * 100 + 50, y: offsetAt(i) + AVATAR / 2 });
  const first = point(0);
  const last = point(count - 1);
  let d = `M0,${first.y + 18} C16,${first.y + 14} 32,${first.y} ${first.x},${first.y}`;
  for (let i = 1; i < count; i++) {
    const a = point(i - 1);
    const b = point(i);
    d += ` C${a.x + 50},${a.y} ${b.x - 50},${b.y} ${b.x},${b.y}`;
  }
  return `${d} C${last.x + 18},${last.y} ${last.x + 34},${last.y - 14} ${count * 100},${last.y - 18}`;
}

export default function HomeArtists({ artists }: { artists: ArtistCard[] }) {
  const count = artists.length;
  return (
    <div className="home-scroll -mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5 md:mx-0 md:px-0">
      <div className="relative w-max min-w-full">
        <svg
          aria-hidden
          viewBox={`0 0 ${count * 100} ${TRACK}`}
          preserveAspectRatio="none"
          className="absolute inset-x-0 top-0 w-full text-[var(--amani-bronze)]"
          style={{ height: TRACK }}
        >
          <path
            d={trackPath(count)}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <ul
          className="relative grid"
          style={{ gridTemplateColumns: `repeat(${count}, minmax(7rem, 1fr))` }}
        >
          {artists.map((artist, i) => (
            <li key={artist.id} style={{ paddingTop: offsetAt(i) }}>
              <Link
                href={`/profil/${artist.id}`}
                className="home-artist flex flex-col items-center px-1 pb-2 text-center"
              >
                <span className="home-artist-photo rounded-full">
                  <ArtistAvatar name={artist.fullName} size={AVATAR} />
                </span>
                <span className="mt-3 w-full truncate text-sm font-semibold text-[var(--amani-ink)]">
                  {artist.fullName}
                </span>
                <span className="w-full truncate text-[13px] text-[rgba(20,32,28,0.65)]">
                  {artist.hint}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
