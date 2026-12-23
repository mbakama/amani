/** +243812345678 → +243 812 345 678 (les autres pays restent tels quels). */
export function formatPhone(phone?: string | null): string {
  if (!phone) return '';
  return phone.replace(/^(\+243)(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4');
}

/** Recherche tolerante : « 0812 » ou « 812 » retrouvent +243812… */
export function phoneMatches(phone: string | null | undefined, query: string): boolean {
  if (!phone || !/^[\d\s+().-]+$/.test(query)) return false;
  const digits = query.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length > 0 && phone.includes(digits);
}
