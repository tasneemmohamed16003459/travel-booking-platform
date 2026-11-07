import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Flight, FlightStatus } from './schemas/flight.schema';

// FLT-30: a scheduled flight becomes "departed" automatically once its departure time has passed
@Injectable()
export class FlightStatusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FlightStatusService.name);
  private timer?: NodeJS.Timeout;

  constructor(@InjectModel(Flight.name) private readonly flightModel: Model<Flight>) {}

  onModuleInit() {
    void this.markDeparted();
    this.timer = setInterval(() => void this.markDeparted(), 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async markDeparted(): Promise<number> {
    try {
      const result = await this.flightModel.updateMany(
        { status: FlightStatus.SCHEDULED, departureTime: { $lte: new Date() } },
        { $set: { status: FlightStatus.DEPARTED } },
      );
      if (result.modifiedCount > 0) {
        this.logger.log(`Marked ${result.modifiedCount} flight(s) as departed`);
      }
      return result.modifiedCount;
    } catch (error) {
      this.logger.error(`Could not update flight statuses: ${error instanceof Error ? error.message : error}`);
      return 0;
    }
  }
}