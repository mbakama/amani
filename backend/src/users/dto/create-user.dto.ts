import { IsEmail, IsString, MinLength, MaxLength, IsOptional, IsIn, ValidateIf, Matches } from 'class-validator';
import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';

export class SendCodeDto {
  @IsString({ message: 'Le numero de telephone est requis.' })
  @MaxLength(32, { message: 'Numero de telephone invalide.' })
  phone: string;
}

/** Code recu par SMS. Requis seulement si un fournisseur SMS est configure. */
export function IsSmsCode() {
  return applyDecorators(
    IsOptional(),
    Transform(({ value }) => typeof value === 'string' ? value.replace(/\s/g, '') : value),
    Matches(/^\d{6}$/, { message: 'Le code contient 6 chiffres.' }),
  );
}

export class CreateUserDto extends SendCodeDto {
  @IsSmsCode()
  code?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(2)
  @MaxLength(255)
  fullName: string;

  // 'visitor' (par defaut) ou 'artist' - une demande d'artiste declenche une verification admin
  @IsOptional()
  @IsIn(['visitor', 'artist'])
  role?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  discipline?: string;

  @ValidateIf(dto => dto.role === 'artist' || dto.verificationReference !== undefined)
  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(2)
  @MaxLength(2000)
  verificationReference?: string;
}
