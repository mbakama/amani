'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getSessionUser, getToken, type SessionUser } from '../lib/auth';
import { isActivePath } from '../lib/nav';

// Navigation desktop — le bottom nav reste pour mobile.
// Sur l'accueil : transparente sur le hero, fond solide une fois le scroll demarre.
export default function TopNav() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setSession(getSessionUser());
    setLoggedIn(Boolean(getToken()));
  }, [pathname]);

  useEffect(() => {
    if (!isHome) {
      setScrolled(false);
      return;
    }

    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome]);

  const ghost = isHome && !scrolled;
  const links = [
    { href: '/', label: 'Accueil' },
    { href: '/evenements', label: 'Événements' },
    { href: '/publier', label: 'Publier' },
    loggedIn ? { href: '/profil/moi', label: 'Profil' } : { href: '/connexion', label: 'Connexion' },
    ...(loggedIn ? [] : [{ href: '/inscription', label: 'Inscription' }]),
    ...(session?.role === 'admin' ? [{ href: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 hidden md:block transition-colors duration-200 ${
        ghost
          ? 'border-transparent bg-transparent'
          : 'border-b border-line bg-surface/95 backdrop-blur'
      }`}
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-6 py-3">
        <Link href="/" className="inline-flex shrink-0 items-center" aria-label="Amani — Accueil">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-nav.png"
            alt="Amani"
            className={`h-14 w-auto object-contain object-left md:h-16 ${
              ghost ? 'drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)]' : ''
            }`}
          />
        </Link>
        <nav aria-label="Navigation principale" className={`site-nav ${ghost ? 'is-ghost' : ''}`}>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActivePath(pathname, link.href) ? 'page' : undefined}
              className="site-nav-link"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
