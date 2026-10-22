import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type AttractionDocument = Attraction & Document;

@Schema()
export class Attraction {
  @Prop({ required: true, unique: true })
  attraction_id: string; 

  @Prop({ required: true })
  name: string; 

  @Prop({ required: true })
  city_id: string; 
}

export const AttractionSchema = SchemaFactory.createForClass(Attraction);