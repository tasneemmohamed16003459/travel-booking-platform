import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

// ACC-15, ACC-16: optional reason, kept in the audit log and sent in the notification
export class StatusChangeDto {
  @ApiPropertyOptional({ example: 'Repeated policy violations' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(300)
  reason?: string;
}