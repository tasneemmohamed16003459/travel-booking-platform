import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { HOLD_SWEEP_INTERVAL_MS } from './hotel-bookings.constants';
import { HotelBookingsService } from './hotel-bookings.service';

// HTL-18: releases expired holds in the background, so rooms come back even if nobody
// searches or books them. Bookings also release expired holds themselves when they are read.
@Injectable()
export class HotelHoldExpiryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HotelHoldExpiryService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly bookingsService: HotelBookingsService) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.sweep(), HOLD_SWEEP_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async sweep() {
    if (this.running) return;
    this.running = true;
    try {
      const expired = await this.bookingsService.releaseExpiredHolds();
      const completed = await this.bookingsService.completeFinishedStays();
      if (expired || completed) {
        this.logger.log(`Released ${expired} expired hold(s), completed ${completed} stay(s)`);
      }
    } catch (error) {
      this.logger.error(`Hold clean-up failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}
