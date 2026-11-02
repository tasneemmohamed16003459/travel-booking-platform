import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsMongoId,
} from 'class-validator';

import { NotificationType } from '../schemas/notification.schema';

export class CreateNotificationDto {
  @IsMongoId()
  recipient: string;

  @IsEnum(NotificationType)
  type: NotificationType;

  @IsString()
  @IsNotEmpty()
  message: string;
}