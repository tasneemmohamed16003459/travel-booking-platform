import { IsString, IsNotEmpty, IsMongoId, IsEnum, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ReportContentType } from '../schemas/report.schema';

export class CreateReportDto {
  // GEN-09: only these four kinds of content can be reported
  @ApiProperty({ enum: ReportContentType, example: ReportContentType.POST })
  @IsEnum(ReportContentType)
  contentType: ReportContentType;

  @ApiProperty()
  @IsMongoId()
  contentId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}