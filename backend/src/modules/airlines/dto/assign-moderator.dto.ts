import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId } from 'class-validator';

export class AssignModeratorDto {
  @ApiProperty({ description: 'User id of the airline moderator to assign' })
  @IsMongoId()
  moderatorId: string;
}