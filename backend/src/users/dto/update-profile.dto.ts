import { IsEmail, IsOptional, IsString, IsUrl, MinLength, MaxLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { IsSmsCode } from './create-user.dto';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  fullName?: string;

  // Peut etre remplace, mais pas vide une fois renseigne
  @IsOptional()
  @IsString()
  @MaxLength(32, { message: 'Numero de telephone invalide.' })
  phone?: string;

  // Seulement pour changer de numero
  @IsSmsCode()
  code?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== '' && v != null)
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  bio?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== '' && v != null)
  @IsUrl({ require_tld: false, protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  avatarUrl?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== '' && v != null)
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password?: string;
}
