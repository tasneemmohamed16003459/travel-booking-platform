import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { ReportContentType, ReportStatus } from '../../reports/schemas/report.schema';

// GEN-10: GET /api/admin/reports filters (GEN-05: paginated)
export class ReportQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ReportStatus, default: ReportStatus.OPEN })
  @IsOptional()
  @IsEnum(ReportStatus)
  status: ReportStatus = ReportStatus.OPEN;

  @ApiPropertyOptional({ enum: ReportContentType })
  @IsOptional()
  @IsEnum(ReportContentType)
  contentType?: ReportContentType;
}