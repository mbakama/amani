import { IsEnum, IsString, IsOptional, IsUrl, IsInt, Min, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { WorkType, WorkSourceType } from '../entities/work.entity';

export class CreateWorkDto {
  @IsEnum(WorkType)
  type: WorkType;

  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(1)
  @MaxLength(255)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  style?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  city?: string;

  @IsEnum(WorkSourceType)
  sourceType: WorkSourceType;

  @ValidateIf(dto => dto.sourceType === WorkSourceType.FILE || dto.fileUrl !== undefined)
  @IsUrl({ require_tld: false, protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  fileUrl?: string;

  @ValidateIf(dto => dto.sourceType === WorkSourceType.LINK || dto.externalUrl !== undefined)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  externalUrl?: string;

  @ValidateIf(dto => dto.sourceType === WorkSourceType.TEXT || dto.textContent !== undefined)
  @IsString()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(1)
  @MaxLength(50000)
  textContent?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  durationSeconds?: number;
}
