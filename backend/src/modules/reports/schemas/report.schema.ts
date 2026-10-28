import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type ReportDocument = Report & Document;

@Schema({ timestamps: true })
export class Report {
  @Prop({ required: true })
  contentType: string;

  @Prop({ required: true })
  contentId: string;

  @Prop({ required: true })
  reason: string;

  // FIX: Use Types.ObjectId for references
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  reportedBy: Types.ObjectId; 

  @Prop({ default: 'Open' })
  status: string;
}
export const ReportSchema = SchemaFactory.createForClass(Report);