import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type CityDocument = City & Document;

@Schema()
export class City {
  @Prop({ required: true, unique: true })
  city_id: string; 

  @Prop({ required: true })
  name: string; 

  @Prop({ required: true })
  country_code: string; 
}
export const CitySchema = SchemaFactory.createForClass(City);