import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateHotelDto } from './create-hotel.dto';

// moderatorId is left out so a moderator cannot hand their hotel to someone else
export class UpdateHotelDto extends PartialType(OmitType(CreateHotelDto, ['moderatorId'])) {}
