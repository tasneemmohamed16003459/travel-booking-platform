import { IsString, IsNotEmpty, IsMongoId } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateReportDto {
  @ApiProperty({ example: 'Post' })
  @IsString()
  @IsNotEmpty()
  contentType: string;

  @ApiProperty()
  @IsMongoId()
  contentId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  reason: string;
}