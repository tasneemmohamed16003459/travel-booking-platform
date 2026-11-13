import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsMongoId, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { AuditAction } from '../schemas/audit-log.schema';

// GEN-07: filters for GET /api/admin/audit-logs (GEN-05: paginated)
export class AuditLogQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: AuditAction })
  @IsOptional()
  @IsEnum(AuditAction)
  action?: AuditAction;

  @ApiPropertyOptional({ description: 'Only actions by this admin' })
  @IsOptional()
  @IsMongoId()
  adminId?: string;

  @ApiPropertyOptional({ example: '2026-11-01', description: 'From this date (inclusive)' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-30', description: 'Up to this date (inclusive)' })
  @IsOptional()
  @IsDateString()
  to?: string;
}