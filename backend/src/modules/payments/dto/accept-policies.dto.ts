import { ApiProperty } from '@nestjs/swagger';
import { Equals } from 'class-validator';

export class AcceptPoliciesDto {
  @ApiProperty({ example: true, description: 'Must be true: the guest has read and accepts the policies' })
  @Equals(true, { message: 'You must accept the policies to continue' })
  accepted: boolean;
}
