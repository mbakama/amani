const inSection = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

// Ecrans sans entree de menu : ils allument celle dont ils dependent.
const CHILDREN: Record<string, string[]> = {
  '/connexion': ['/mot-de-passe-oublie', '/reinitialiser-mot-de-passe'],
};

/** Vrai si `href` est la page affichee, ou la section qui la contient. */
export function isActivePath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === '/') return pathname === '/';
  return [href, ...(CHILDREN[href] ?? [])].some((path) => inSection(pathname, path));
}
