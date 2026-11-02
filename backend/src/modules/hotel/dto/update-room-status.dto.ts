import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateRoomStatusDto {
  @ApiProperty({ example: false, description: 'false deactivates the room, true reactivates it' })
  @IsBoolean()
  isActive: boolean;
}
