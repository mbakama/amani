import Link from 'next/link';
import HomeHeroCarousel from './HomeHeroCarousel';
import Curve from './Curve';

export default function HomeHero() {
  return (
    <section className="home-hero relative isolate w-full overflow-hidden bg-[var(--amani-forest)] text-white">
      <HomeHeroCarousel />

      <div className="home-hero-content relative z-[3] mx-auto w-full max-w-[1100px] px-4 sm:px-5 md:px-8">
        <div className="md:max-w-[17.5rem] lg:max-w-[27rem]">
          <p className="home-fade-up home-brand font-display text-[3.5rem] font-semibold leading-none tracking-tight md:text-[5.25rem] lg:text-[7rem]">
            Amani
          </p>
          <h1 className="home-fade-up home-fade-up-delay-1 mt-3 text-balance font-display text-[1.6rem] font-medium leading-tight md:mt-5 md:text-[2rem] lg:text-[2.5rem]">
            La création qui rassemble
          </h1>
          <p className="home-fade-up home-fade-up-delay-2 mt-3 max-w-[38ch] text-[15px] leading-relaxed text-white/85 md:mt-5 lg:text-[17px]">
            Musique, slam et poésie des artistes baha&apos;is de RDC, à écouter, partager et célébrer.
          </p>
          <div className="home-fade-up home-fade-up-delay-3 mt-6 flex flex-wrap gap-3 md:mt-8">
            <a href="#nouveautes" className="home-cta-primary">
              Écouter
            </a>
            <Link href="/evenements" className="home-cta-secondary">
              Événements
            </Link>
          </div>
        </div>
      </div>

      <Curve className="absolute inset-x-0 -bottom-px z-[2] text-[var(--amani-paper)]" />
    </section>
  );
}
