import { PartialType } from '@nestjs/swagger';
import { CreateDayDto } from './create-day.dto';

// ITN-05 edit: body of PATCH /api/itineraries/:id/days/:dayId
export class UpdateDayDto extends PartialType(CreateDayDto) {}
