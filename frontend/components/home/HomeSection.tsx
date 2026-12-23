import Link from 'next/link';
import type { ReactNode } from 'react';

export default function HomeSection({
  title,
  subtitle,
  action,
  id,
  tone = 'light',
  children,
}: {
  title: string;
  subtitle?: string;
  action?: { href: string; label: string };
  id?: string;
  /** `dark` : section posee sur une bande verte. */
  tone?: 'light' | 'dark';
  children: ReactNode;
}) {
  const dark = tone === 'dark';
  return (
    <section
      id={id}
      className="mx-auto w-full max-w-[1100px] scroll-mt-20 px-4 py-9 sm:px-5 md:px-8 md:py-12"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2
            className={`font-display text-[1.6rem] font-semibold leading-tight tracking-tight md:text-[2.25rem] ${
              dark ? 'text-white' : 'text-[var(--amani-ink)]'
            }`}
          >
            {title}
          </h2>
          {subtitle && (
            <p
              className={`mt-1.5 text-[15px] leading-snug ${
                dark ? 'text-white/80' : 'text-[rgba(20,32,28,0.65)]'
              }`}
            >
              {subtitle}
            </p>
          )}
        </div>
        {action && (
          <Link
            href={action.href}
            className={`text-sm font-medium underline decoration-[var(--amani-bronze)] decoration-2 underline-offset-[6px] ${
              dark ? 'text-white' : 'text-[var(--amani-forest)]'
            }`}
          >
            {action.label}
          </Link>
        )}
      </div>
      <div className="mt-6 md:mt-8">{children}</div>
    </section>
  );
}
