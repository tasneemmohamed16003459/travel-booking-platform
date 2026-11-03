import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateCabinDto } from './create-cabin.dto';

// The cabin class of an existing cabin can't change
export class UpdateCabinDto extends PartialType(OmitType(CreateCabinDto, ['cabinClass'] as const)) {}