import { PartialType } from '@nestjs/swagger';
import { CreateBudgetEntryDto } from './create-budget-entry.dto';

// ITN-14 edit: body of PATCH /api/budgets/:id
export class UpdateBudgetEntryDto extends PartialType(CreateBudgetEntryDto) {}
