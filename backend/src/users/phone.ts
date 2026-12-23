import { BadRequestException } from '@nestjs/common';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

/**
 * Mobiles de RDC uniquement pour l'instant (un numero fixe ne recoit pas de SMS).
 * Format unique en base : E.164 (+243812345678).
 * `extract: false` : la saisie entiere doit etre un numero, pas un texte qui en contient un.
 */
export function normalizePhone(input: string): string | null {
  const phone = parsePhoneNumberFromString(input.trim(), { defaultCountry: 'CD', extract: false });
  const accepted = phone?.country === 'CD' && phone.getType() === 'MOBILE' && !phone.ext;
  return accepted ? phone.number : null;
}

export function requirePhone(input: string): string {
  const phone = normalizePhone(input);
  if (!phone) {
    throw new BadRequestException(
      'Numero invalide. Seuls les mobiles de RDC (+243) sont acceptes pour le moment. Exemple : 0812345678',
    );
  }
  return phone;
}
