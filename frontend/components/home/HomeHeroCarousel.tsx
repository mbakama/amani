'use client';

import { useEffect, useState } from 'react';

const SLIDES = [
  {
    src: '/hero/jeune-chanteuse.webp',
    alt: 'Jeune femme aux écouteurs en train de chanter',
    position: 'object-[42%_20%] md:object-[45%_center]',
  },
  {
    src: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1400&q=75',
    alt: 'Concert en direct',
    position: 'object-[center_40%] md:object-center',
  },
  {
    src: '/hero/amani-image.webp',
    alt: 'Microphone et ambiance musicale',
    position: 'object-[30%_35%] md:object-[32%_center]',
  },
  {
    src: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1400&q=75',
    alt: 'Studio et instruments',
    position: 'object-[70%_center] md:object-center',
  },
];

const INTERVAL_MS = 6500;

export default function HomeHeroCarousel() {
  const [index, setIndex] = useState(0);
  // Les autres photos se chargent apres la premiere, pour ne pas ralentir l'arrivee.
  const [loadAll, setLoadAll] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setLoadAll(true), 2500);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [index]);

  return (
    <div className="home-hero-media" role="group" aria-roledescription="carrousel" aria-label="Photos">
      {/* Decoupes en proportions (0 a 1) : bas courbe sur mobile, bord gauche courbe sur ordinateur */}
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <clipPath id="home-photo-bottom" clipPathUnits="objectBoundingBox">
            <path d="M0,0 L1,0 L1,0.8 C0.84,0.98 0.66,1.04 0.44,0.94 C0.26,0.86 0.12,0.84 0,0.93 Z" />
          </clipPath>
          <clipPath id="home-photo-side" clipPathUnits="objectBoundingBox">
            <path d="M0.2,0 C0.02,0.2 0.02,0.36 0.12,0.54 C0.22,0.72 0.2,0.86 0.06,1 L1,1 L1,0 Z" />
          </clipPath>
        </defs>
      </svg>

      <div className="home-hero-photo">
        {SLIDES.map((slide, i) => (
          <div
            key={slide.src}
            className={`home-carousel-slide absolute inset-0 ${i === index ? 'is-active' : ''}`}
            aria-hidden={i !== index}
          >
            {(i === index || loadAll) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={slide.src} alt={slide.alt} className={`h-full w-full object-cover ${slide.position}`} />
            )}
          </div>
        ))}
        <div className="home-hero-scrim absolute inset-0 z-[2]" />
      </div>

      {/* Filet bronze qui suit la decoupe */}
      <svg aria-hidden viewBox="0 0 1 1" preserveAspectRatio="none" className="home-hero-line md:hidden">
        <path d="M1,0.83 C0.84,1.01 0.66,1.07 0.44,0.97 C0.26,0.89 0.12,0.87 0,0.96" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg aria-hidden viewBox="0 0 1 1" preserveAspectRatio="none" className="home-hero-line hidden md:block">
        <path d="M0.175,0 C-0.005,0.2 -0.005,0.36 0.095,0.54 C0.195,0.72 0.175,0.86 0.035,1" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="home-carousel-dots" role="group" aria-label="Choisir une photo">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.src}
            type="button"
            aria-label={`Photo ${i + 1} : ${slide.alt}`}
            aria-current={i === index}
            onClick={() => setIndex(i)}
            className={`home-carousel-dot ${i === index ? 'is-active' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}
