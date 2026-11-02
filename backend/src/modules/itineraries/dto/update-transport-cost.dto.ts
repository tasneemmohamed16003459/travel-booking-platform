import { PartialType } from '@nestjs/swagger';
import { CreateTransportCostDto } from './create-transport-cost.dto';

// ITN-16 edit: body of PATCH /api/transport-costs/:id
export class UpdateTransportCostDto extends PartialType(CreateTransportCostDto) {}
