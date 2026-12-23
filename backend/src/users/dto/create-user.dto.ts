import { IsEmail, IsString, MinLength, MaxLength, IsOptional, IsIn, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateUserDto {
  @IsString({ message: 'Le numero de telephone est requis.' })
  @MaxLength(32, { message: 'Numero de telephone invalide.' })
  phone: string;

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
