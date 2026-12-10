import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { FavouriteType } from '../schemas/favourite.schema';

export class FavouritesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: FavouriteType, description: 'Leave empty for both' })
  @IsOptional()
  @IsEnum(FavouriteType)
  type?: FavouriteType;
}
