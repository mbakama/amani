'use client';

import Link from 'next/link';
import { useEffect, useState, type FC } from 'react';
import { usePathname } from 'next/navigation';
import { Calendar, Home, PlusCircle, Shield, User } from '@primeicons/react';
import { getSessionUser, getToken, type SessionUser } from '../lib/auth';
import { isActivePath } from '../lib/nav';

type NavIcon = FC<{ size?: number | string; className?: string }>;

type NavLink = {
  href: string;
  label: string;
  Icon: NavIcon;
};

export default function BottomNav() {
  const pathname = usePathname() ?? '';
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    setSession(getSessionUser());
    setLoggedIn(Boolean(getToken()));
  }, [pathname]);

  const isAdmin = session?.role === 'admin';

  const links: NavLink[] = [
    {
      href: '/',
      label: 'Accueil',
      Icon: Home,
    },
    {
      href: '/evenements',
      label: 'Événements',
      Icon: Calendar,
    },
    {
      href: '/publier',
      label: 'Publier',
      Icon: PlusCircle,
    },
    {
      href: !loggedIn ? '/connexion' : '/profil/moi',
      label: loggedIn ? 'Profil' : 'Connexion',
      Icon: User,
    },
  ];

  const navLinks = isAdmin
    ? [
        ...links,
        {
          href: '/admin',
          label: 'Admin',
          Icon: Shield,
        },
      ]
    : links;

  return (
    <nav aria-label="Navigation principale" className="fixed bottom-0 left-0 right-0 z-40 border-t border-[rgba(30,77,61,0.1)] bg-[rgba(242,244,241,0.96)] pb-[env(safe-area-inset-bottom,0px)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-md justify-around py-1">
        {navLinks.map((link) => {
          const active =
            isActivePath(pathname, link.href) ||
            (link.href === '/connexion' && isActivePath(pathname, '/inscription'));
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 text-xs transition-colors ${
                active ? 'font-semibold text-[var(--amani-forest)]' : 'text-[rgba(20,32,28,0.7)]'
              }`}
            >
              <span
                aria-hidden
                className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-[var(--amani-forest)] text-white' : ''
                }`}
              >
                <link.Icon size={20} />
              </span>
              <span className="max-w-full truncate">{link.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
