import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type ReportDocument = Report & Document;

// GEN-09: the kinds of content a user can report
export enum ReportContentType {
  POST = 'Post',
  COMMENT = 'Comment',
  REVIEW = 'Review',
  ITINERARY = 'Itinerary',
}

// GEN-10: a report is open until an admin resolves it
export enum ReportStatus {
  OPEN = 'Open',
  RESOLVED = 'Resolved',
}

// GEN-10: how the admin resolved it
export enum ReportResolution {
  DISMISSED = 'Dismissed',
  HIDDEN = 'Hidden',
  DELETED = 'Deleted',
}

@Schema({ timestamps: true })
export class Report {
  @Prop({ required: true, enum: ReportContentType })
  contentType: ReportContentType;

  @Prop({ required: true })
  contentId: string;

  @Prop({ required: true })
  reason: string;

  // FIX: Use Types.ObjectId for references
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  reportedBy: Types.ObjectId;

  @Prop({ enum: ReportStatus, default: ReportStatus.OPEN })
  status: ReportStatus;

  // GEN-10: filled in when an admin resolves the report
  @Prop({ enum: ReportResolution })
  resolution?: ReportResolution;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  resolvedBy?: Types.ObjectId;

  @Prop()
  resolvedAt?: Date;

  @Prop({ trim: true })
  adminNote?: string;
}
export const ReportSchema = SchemaFactory.createForClass(Report);

// GEN-10: the admin queue lists open reports; resolving finds every report on one item
ReportSchema.index({ status: 1, createdAt: -1 });
ReportSchema.index({ contentType: 1, contentId: 1 });