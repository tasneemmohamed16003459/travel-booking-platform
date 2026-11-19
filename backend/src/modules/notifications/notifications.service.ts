import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { Notification, NotificationDocument } from './schemas/notification.schema';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private notificationModel: Model<NotificationDocument>,
  ) {}

  // Get the logged-in user's notifications
  async getMyNotifications(userId: string, query: PaginationQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;
const recipientId = new Types.ObjectId(userId);
    const [notifications, total] = await Promise.all([
      this.notificationModel
        .find({ recipient: recipientId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      this.notificationModel.countDocuments({ recipient: recipientId }),
    ]);

    console.log('NOTIFICATION DEBUG:', {
  userId,
  collection: this.notificationModel.collection.name,
  database: this.notificationModel.db.name,
});

    return {
      notifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Get the number of unread notifications
  async getUnreadCount(userId: string) {
  const recipientId = new Types.ObjectId(userId);

  const count = await this.notificationModel.countDocuments({
    recipient: recipientId,
    isRead: false,
  });

  return { unreadCount: count };
}

  // Mark one of the user's notifications as read
  async markAsRead(userId: string, notificationId: string) {
    if (!Types.ObjectId.isValid(notificationId)) {
      throw new BadRequestException('Invalid notification ID');
    }

    const notification = await this.notificationModel
      .findOneAndUpdate(
        {
  _id: notificationId,
  recipient: new Types.ObjectId(userId),
},
        { $set: { isRead: true } },
        { new: true },
      )
      .lean()
      .exec();

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return {
      message: 'Notification marked as read',
      notification,
    };
  }
}