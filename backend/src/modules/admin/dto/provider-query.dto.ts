import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { ProviderPathType } from '../admin.constants';

// ACC-15: GET /api/admin/providers filters (GEN-05: paginated)
export class ProviderQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ProviderPathType, default: ProviderPathType.HOTEL })
  @IsOptional()
  @IsEnum(ProviderPathType)
  type: ProviderPathType = ProviderPathType.HOTEL;

  @ApiPropertyOptional({ description: 'Part of the name, not case-sensitive' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: 'active' | 'inactive';
}