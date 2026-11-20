import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type AirportDocument = Airport & Document;

@Schema()
export class Airport {
  @Prop({ required: true, unique: true })
  iata_code: string; 

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  city_id: string;

  @Prop({ required: true })
  country_code: string;

  // GEN-06: IANA name, used to show flight times in the airport's local time
  @Prop({ required: true })
  timezone: string;
}
export const AirportSchema = SchemaFactory.createForClass(Airport);