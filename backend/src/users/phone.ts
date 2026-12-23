import { BadRequestException } from '@nestjs/common';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

/**
 * Format unique en base : E.164 (+243812345678). Sans indicatif, le numero est lu comme RDC.
 * `extract: false` : la saisie entiere doit etre un numero, pas un texte qui en contient un.
 */
export function normalizePhone(input: string): string | null {
  const phone = parsePhoneNumberFromString(input.trim(), { defaultCountry: 'CD', extract: false });
  return phone?.isValid() && !phone.ext ? phone.number : null;
}

export function requirePhone(input: string): string {
  const phone = normalizePhone(input);
  if (!phone) {
    throw new BadRequestException(
      "Numero de telephone invalide. Exemple : 0812345678, ou avec l'indicatif du pays : +250…",
    );
  }
  return phone;
}
