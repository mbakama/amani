import Link from 'next/link';
import Curve from '@/components/home/Curve';
import HomeArtists, { type ArtistCard } from '@/components/home/HomeArtists';
import HomeHero from '@/components/home/HomeHero';
import HomeSection from '@/components/home/HomeSection';
import HomeWorkCard from '@/components/home/HomeWorkCard';
import HomePublications from '@/components/home/HomePublications';
import { apiGet, type Work, type EventItem } from '@/lib/api';

const TYPE_HINT: Record<Work['type'], string> = {
  music: 'Musique',
  slam: 'Slam & Poésie',
  poem: 'Poésie',
};

export default async function HomePage() {
  const results = await Promise.allSettled([
    apiGet<Work[]>('/works/featured'),
    apiGet<Work[]>('/works'),
    apiGet<EventItem[]>('/events'),
  ]);
  const featured = results[0].status === 'fulfilled' ? results[0].value : [];
  const recent = results[1].status === 'fulfilled' ? results[1].value : [];
  const events = results[2].status === 'fulfilled' ? results[2].value : [];
  const apiUnavailable = results.some(result => result.status === 'rejected');

  const liveNow = events.find((e) => e.isLiveNow);

  const artists = Array.from(
    new Map(
      recent.map((w) => {
        const hint = w.style?.trim() || TYPE_HINT[w.type];
        return [
          w.artist.id,
          {
            id: w.artist.id,
            fullName: w.artist.fullName,
            hint,
          } satisfies ArtistCard,
        ] as const;
      }),
    ).values(),
  ).slice(0, 8);

  const featuredIds = new Set(featured.map((w) => w.id));
  const nouveautes = recent.filter((w) => !featuredIds.has(w.id)).slice(0, 12);

  return (
    <main className="home-page">
      <HomeHero />
      {apiUnavailable && (
        <HomeSection title="Chargement incomplet">
          <p role="status" className="text-sm text-[var(--amani-forest)]">
            Certains contenus sont momentanément indisponibles. Réessaie dans quelques instants.
          </p>
          <Link href="/" className="mt-3 inline-block text-sm underline">Réessayer</Link>
        </HomeSection>
      )}

      {liveNow && (
        <section
          aria-label="En direct"
          className="mx-auto w-full max-w-[1100px] px-4 pt-8 sm:px-5 md:px-8 md:pt-6"
        >
          <div className="home-live flex flex-col gap-5 bg-white p-6 md:flex-row md:items-center md:justify-between md:px-10 md:py-7">
            <div className="min-w-0">
              <p className="flex items-center gap-2.5 text-sm font-medium text-[#b03f2f]">
                <span className="home-live-dot" aria-hidden />
                En direct de {liveNow.city}
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold leading-tight text-[var(--amani-ink)] md:text-[1.75rem]">
                {liveNow.title}
              </p>
            </div>
            <Link href="/evenements" className="home-btn-forest w-fit flex-shrink-0">
              Rejoindre
            </Link>
          </div>
        </section>
      )}

      {artists.length > 0 && (
        <HomeSection title="Artistes à découvrir" subtitle="Les voix qui viennent de publier">
          <HomeArtists artists={artists} />
        </HomeSection>
      )}

      {featured.length > 0 && (
        <div className="text-[var(--amani-forest)]">
          <Curve shape="fall" />
          <div className="bg-[var(--amani-forest)]">
            <HomeSection
              tone="dark"
              title="Sélection de la semaine"
              subtitle="Choisie par l'équipe Amani"
            >
              <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
                {featured.map((w) => (
                  <HomeWorkCard key={w.id} work={w} />
                ))}
              </div>
            </HomeSection>
          </div>
          <Curve shape="fall" className="-mt-px rotate-180" />
        </div>
      )}

      <HomeSection id="nouveautes" title="Dernières publications">
        {results[1].status === 'rejected' ? (
          <p role="status" className="text-sm text-[var(--amani-forest)]">Les publications n&apos;ont pas pu être chargées.</p>
        ) : nouveautes.length === 0 ? (
          <p className="home-live bg-white p-6 text-[15px] text-[rgba(20,32,28,0.7)] md:px-10">
            {recent.length > 0
              ? 'Toutes les œuvres récentes sont dans la sélection de la semaine.'
              : 'Aucune œuvre publiée pour le moment. La première pourrait être la tienne.'}
          </p>
        ) : (
          <HomePublications works={nouveautes} />
        )}
      </HomeSection>

      <div className="home-closing text-[var(--amani-mist)]">
        <Curve />
        <div className="bg-[var(--amani-mist)] text-[var(--amani-ink)]">
          <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 pb-14 pt-8 sm:px-5 md:flex-row md:items-end md:justify-between md:px-8 md:pb-20">
            <div>
              <h2 className="font-display text-[1.75rem] font-semibold leading-tight tracking-tight md:text-[2.5rem]">
                Tu chantes, tu slames, tu écris ?
              </h2>
              <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-[rgba(20,32,28,0.75)] md:text-base">
                Partage ta musique, ton slam ou ton poème avec toute la communauté. Un administrateur
                valide ton compte artiste avant ta première publication.
              </p>
            </div>
            <Link href="/publier" className="home-btn-forest w-fit flex-shrink-0">
              Publier une œuvre
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
