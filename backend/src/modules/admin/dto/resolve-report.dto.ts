import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  IsBoolean,
  Equals,
  ValidateIf,
} from 'class-validator';

// GEN-10: the three ways an admin can resolve a report
export enum ReportAction {
  DISMISS = 'dismiss',
  HIDE = 'hide',
  DELETE = 'delete',
}

export class ResolveReportDto {
  @ApiProperty({ enum: ReportAction })
  @IsEnum(ReportAction)
  action: ReportAction;

  @ApiPropertyOptional({
    example: true,
    description: 'Required when action is delete.',
  })
  @ValidateIf((o) => o.action === ReportAction.DELETE)
  @IsBoolean()
  @Equals(true, { message: 'Deletion must be confirmed' })
  confirmed?: boolean;

  @ApiPropertyOptional({ example: 'Spam link in the post body' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(300)
  note?: string;
}