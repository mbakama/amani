import { IsEnum, IsString, IsDateString, IsUrl, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { EventKind } from '../entities/event.entity';

export class CreateEventDto {
  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(1)
  @MaxLength(255)
  title: string;

  @IsEnum(EventKind)
  kind: EventKind;

  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(1)
  @MaxLength(255)
  city: string;

  @IsDateString()
  startsAt: string;

  @ValidateIf(dto => dto.kind === EventKind.ONLINE_LIVE || dto.streamUrl !== undefined)
  @IsUrl({ require_tld: false, protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  streamUrl?: string;

  @ValidateIf(dto => dto.kind === EventKind.IN_PERSON || dto.venueAddress !== undefined)
  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(1)
  @MaxLength(255)
  venueAddress?: string;
}
