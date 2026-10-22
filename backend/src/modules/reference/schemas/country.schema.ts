import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type CountryDocument = Country & Document;

@Schema()
export class Country {
  @Prop({ required: true, unique: true })
  code: string; 

  @Prop({ required: true })
  name: string; 

  @Prop({ required: true })
  currency: string; 
}
export const CountrySchema = SchemaFactory.createForClass(Country);