import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { NotificationsService } from './notifications.service';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

@ApiTags('Notifications')
@UseGuards(AuthGuard('jwt'))
@Controller('api/notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  // GEN-01: Get my notifications
  @Get()
  @ApiOperation({ summary: 'Get my notifications' })
  getMyNotifications(
    @Req() req: any,
    @Query() query: PaginationQueryDto,
  ) {
    return this.notificationsService.getMyNotifications(
      req.user.userId,
      query,
    );
  }

  // GEN-01: Get my unread notification count
  @Get('unread-count')
  @ApiOperation({ summary: 'Get my unread notification count' })
  getUnreadCount(@Req() req: any) {
    return this.notificationsService.getUnreadCount(
      req.user.userId,
    );
  }

  // GEN-01: Mark one notification as read
  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  markAsRead(
    @Req() req: any,
    @Param('id') id: string,
  ) {
    return this.notificationsService.markAsRead(
      req.user.userId,
      id,
    );
  }
}