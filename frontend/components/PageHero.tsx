import type { ReactNode } from 'react';
import Curve from './home/Curve';

/** Haut de page des ecrans interieurs : texte sur fond vert, photo decoupee par une courbe. */
export default function PageHero({
  title,
  text,
  image,
  alt,
  position = 'object-center',
  children,
}: {
  title: string;
  text: string;
  image: string;
  alt: string;
  position?: string;
  children?: ReactNode;
}) {
  return (
    <header className="ev-hero relative isolate overflow-hidden bg-[var(--amani-forest)] text-white">
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <clipPath id="ev-photo-bottom" clipPathUnits="objectBoundingBox">
            <path d="M0,0 L1,0 L1,0.94 C0.82,0.8 0.66,0.8 0.46,0.9 C0.28,0.99 0.12,1 0,0.88 Z" />
          </clipPath>
          <clipPath id="ev-photo-side" clipPathUnits="objectBoundingBox">
            <path d="M0.02,0 C0.2,0.22 0.24,0.4 0.14,0.62 C0.06,0.8 0.08,0.92 0.18,1 L1,1 L1,0 Z" />
          </clipPath>
        </defs>
      </svg>

      <div className="ev-hero-media">
        <div className="ev-hero-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={alt} className={`h-full w-full object-cover ${position}`} />
        </div>
        <svg aria-hidden viewBox="0 0 1 1" preserveAspectRatio="none" className="home-hero-line md:hidden">
          <path d="M1,0.98 C0.82,0.84 0.66,0.84 0.46,0.94 C0.28,1.03 0.12,1.04 0,0.92" vectorEffect="non-scaling-stroke" />
        </svg>
        <svg aria-hidden viewBox="0 0 1 1" preserveAspectRatio="none" className="home-hero-line hidden md:block">
          <path d="M-0.005,0 C0.175,0.22 0.215,0.4 0.115,0.62 C0.035,0.8 0.055,0.92 0.155,1" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      <div className="ev-hero-content relative z-[3] mx-auto w-full max-w-[1100px] px-4 sm:px-5 md:px-8">
        <div className="md:max-w-[19rem] lg:max-w-[28rem]">
          <h1 className="font-display text-[2.75rem] font-semibold leading-none tracking-tight md:text-[3.25rem] lg:text-[4.5rem]">
            {title}
          </h1>
          <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-white/85 md:mt-5 lg:text-[17px]">
            {text}
          </p>
          {children}
        </div>
      </div>

      <Curve className="absolute inset-x-0 -bottom-px z-[2] text-[var(--amani-paper)]" />
    </header>
  );
}
