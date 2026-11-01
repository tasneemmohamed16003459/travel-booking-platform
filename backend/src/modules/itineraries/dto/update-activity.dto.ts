import { PartialType } from '@nestjs/swagger';
import { CreateActivityDto } from './create-activity.dto';

// ITN-10 edit: body of PATCH /api/activities/:id
export class UpdateActivityDto extends PartialType(CreateActivityDto) {}
