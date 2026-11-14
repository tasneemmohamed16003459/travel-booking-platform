import { ConflictException, Injectable } from '@nestjs/common';
import { join } from 'path';
import PDFDocument from 'pdfkit';
import { Types } from 'mongoose';
import { toLocalTime } from '../../common/utils/timezone.util';
import { FlightBookingStatus } from '../flights/schemas/flight-booking.schema';
import { FlightBookingsService } from './flight-bookings.service';
import { pdfTextRuns } from './pdf-text.util';

@Injectable()
export class FlightTicketService {
  constructor(private readonly bookings: FlightBookingsService) {}

  async generate(id: Types.ObjectId, userId: string) {
    const booking = await this.bookings.owned(id.toString(), userId);
    if (
      ![FlightBookingStatus.CONFIRMED, FlightBookingStatus.COMPLETED].includes(
        booking.status,
      ) ||
      !booking.paymentId
    ) {
      throw new ConflictException(
        'An e-ticket is available only for a paid Confirmed or Completed booking',
      );
    }
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      bufferPages: true,
      info: {
        Title: `E-ticket ${booking.bookingReference}`,
        Author: 'Travel Booking Platform',
      },
    });
    const chunks: Buffer[] = [];
    const finished = new Promise<Buffer>((resolve, reject) => {
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });
    doc.font(join(__dirname, 'assets', 'DejaVuSans.ttf'));
    const line = (text: string, size = 10, color = '#213247') => {
      doc.fontSize(size).fillColor(color);
      const runs = pdfTextRuns(text);
      for (const [index, run] of runs.entries()) {
        doc.text(run.text, {
          width: 499,
          lineGap: 4,
          continued: index < runs.length - 1,
          // A supplied features array bypasses per-word font caching, so the
          // entire Arabic run is shaped in its correct reading order.
          ...(run.rtl ? { features: [] } : {}),
        });
      }
    };
    for (const [index, segment] of booking.segments.entries()) {
      if (index) doc.addPage();
      line('TRAVEL BOOKING PLATFORM', 10, '#39726A');
      doc.moveDown(0.5);
      line('Flight e-ticket', 26);
      line(`Reference: ${booking.bookingReference}`, 13);
      line(
        `Status: ${booking.status}  |  Segment ${index + 1} of ${booking.segments.length}`,
      );
      doc.moveDown();
      line(
        `${segment.origin.iataCode}  to  ${segment.destination.iataCode}`,
        22,
      );
      line(
        `${segment.airlineName}  |  ${segment.flightNumber}  |  ${segment.cabinClass.replaceAll('_', ' ')}`,
        12,
      );
      doc.moveDown(0.5);
      line(`From: ${segment.origin.name}`);
      line(
        `Departure: ${toLocalTime(segment.departureTime, segment.origin.timezone)} (${segment.origin.timezone})`,
      );
      line(`To: ${segment.destination.name}`);
      line(
        `Arrival: ${toLocalTime(segment.arrivalTime, segment.destination.timezone)} (${segment.destination.timezone})`,
      );
      line(
        `Duration: ${(segment.arrivalTime.getTime() - segment.departureTime.getTime()) / 60_000} minutes`,
      );
      doc.moveDown();
      line('Passengers', 15);
      for (const [passengerIndex, passenger] of booking.passengers.entries()) {
        doc.moveDown(0.3);
        line(
          `${passengerIndex + 1}. ${passenger.name} (${passenger.type})`,
          11,
        );
        // Keep the downloadable document useful without disclosing the full passport number.
        line(
          `Date of birth: ${passenger.dateOfBirth.toISOString().slice(0, 10)}  |  Passport/ID ending: ${passenger.passportNumber.slice(-4)}`,
        );
        line(
          `Extra bags: ${passenger.extraBags}${passenger.extraBagWeights.length ? ` (${passenger.extraBagWeights.join(', ')} kg)` : ''}`,
        );
      }
      doc.moveDown();
      line(
        `Included checked baggage: ${segment.baggagePolicy.freeCheckedPieces} bag(s), ${segment.baggagePolicy.freeCheckedMaxKg} kg per bag`,
      );
      line(
        `Segment total: ${segment.totalPrice.toFixed(2)} ${booking.currency}`,
      );
      line(
        `Total paid for all segments: ${booking.totalPrice.toFixed(2)} ${booking.currency}`,
        12,
      );
      doc.moveDown();
      line(
        'All flight times are local to the airport shown. Present valid travel identification at check-in. This e-ticket is not a boarding pass.',
        9,
        '#596A7B',
      );
    }
    const pages = doc.bufferedPageRange();
    for (let index = pages.start; index < pages.start + pages.count; index++) {
      doc.switchToPage(index);
      doc
        .fontSize(8)
        .fillColor('#596A7B')
        .text(
          `${booking.bookingReference} | Page ${index + 1} of ${pages.count}`,
          48,
          804,
          { lineBreak: false },
        );
    }
    doc.end();
    return {
      buffer: await finished,
      filename: `${booking.bookingReference}-e-ticket.pdf`,
    };
  }
}
