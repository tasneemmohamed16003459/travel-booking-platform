import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type AuditLogDocument = AuditLog & Document;

// GEN-07: every important admin action that must be traceable
export enum AuditAction {
  CREATE_MODERATOR = 'Create Moderator', // ACC-13
  RESET_PASSWORD = 'Reset Password', // ACC-07a
  SUSPEND_ACCOUNT = 'Suspend Account', // ACC-15, ACC-16
  REACTIVATE_ACCOUNT = 'Reactivate Account', // ACC-15, ACC-16
  DEACTIVATE_PROVIDER = 'Deactivate Provider', // ACC-15
  REACTIVATE_PROVIDER = 'Reactivate Provider', // ACC-15
  DISMISS_REPORT = 'Dismiss Report', // GEN-10
  HIDE_CONTENT = 'Hide Content', // GEN-10
    UNHIDE_CONTENT = 'Unhide Content', // GEN-10
  DELETE_CONTENT = 'Delete Content', // GEN-10
}

// GEN-07: audit records are never edited, so only createdAt is kept
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class AuditLog {
  // The admin who performed the action
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  admin: Types.ObjectId;

  @Prop({ enum: AuditAction, required: true })
  action: AuditAction;

  // What was acted on, e.g. "User", "Hotel", "Airline", "Post", "Report"
  @Prop({ required: true })
  targetType: string;

  @Prop({ required: true })
  targetId: string;

  // Optional extra context, e.g. the reason for a suspension
  @Prop({ trim: true })
  details?: string;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

// GEN-07: the log is read newest first and filtered by action
AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ action: 1, createdAt: -1 });