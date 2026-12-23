import { BadRequestException } from '@nestjs/common';
import { parsePhoneNumberFromString } from 'libphonenumber-js';

/** Format unique en base (+243812345678). Sans indicatif, le numero est lu comme RDC. */
export function normalizePhone(input: string): string | null {
  const phone = parsePhoneNumberFromString(input.trim(), 'CD');
  return phone?.isValid() ? phone.number : null;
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
