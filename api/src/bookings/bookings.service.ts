import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/current-user.decorator';
import { CreateBookingDto } from './dto/create-booking.dto';

export const OPENING_TIME = '08:00';
export const CLOSING_TIME = '20:00';
export const MAX_BOOKING_MINUTES = 4 * 60;

const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateBookingDto, today: string = new Date().toISOString().slice(0, 10)) {
    const { spaceId, date, startTime, endTime } = dto;

    // --- 1. Validate the requested window on its own ---
    if (toMinutes(endTime) <= toMinutes(startTime)) {
      throw new BadRequestException('endTime must be after startTime');
    }
    if (startTime < OPENING_TIME || endTime > CLOSING_TIME) {
      throw new BadRequestException(`Spaces can only be booked between ${OPENING_TIME} and ${CLOSING_TIME}`);
    }
    if (toMinutes(endTime) - toMinutes(startTime) > MAX_BOOKING_MINUTES) {
      throw new BadRequestException('A single booking cannot be longer than 4 hours');
    }
    if (date < today) {
      throw new BadRequestException('Cannot book a space in the past');
    }

    const space = await this.prisma.space.findUnique({ where: { id: spaceId } });
    if (!space) throw new NotFoundException(`Space ${spaceId} not found`);

    // --- 2. Conflict check: two ranges overlap iff existing.start < new.end AND existing.end > new.start.
    // Strict < / > means back-to-back bookings (10:00-11:00 then 11:00-12:00) are allowed.
    const conflict = await this.prisma.booking.findFirst({
      where: {
        spaceId,
        date,
        status: 'CONFIRMED',
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });
    if (conflict) {
      throw new ConflictException(
        `${space.name} is already booked from ${conflict.startTime} to ${conflict.endTime} on ${date}`,
      );
    }

    return this.prisma.booking.create({
      data: { userId, spaceId, date, startTime, endTime },
      include: { space: true },
    });
  }

  /** Confirmed bookings for one space on one day - feeds the availability grid and weekly calendar. */
  findForSpace(spaceId: number, from: string, to: string = from) {
    return this.prisma.booking.findMany({
      where: { spaceId, status: 'CONFIRMED', date: { gte: from, lte: to } },
      select: { id: true, date: true, startTime: true, endTime: true, spaceId: true, userId: true },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  findMine(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { space: true },
      orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
    });
  }

  findAll(date?: string) {
    return this.prisma.booking.findMany({
      where: date ? { date } : {},
      include: { space: true, user: { select: { id: true, name: true, email: true } } },
      orderBy: [{ date: 'desc' }, { startTime: 'asc' }],
    });
  }

  async cancel(id: number, user: AuthUser) {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking) throw new NotFoundException(`Booking ${id} not found`);
    if (booking.userId !== user.id && user.role !== 'STEWARD') {
      throw new ForbiddenException('You can only cancel your own bookings');
    }
    if (booking.status === 'CANCELLED') throw new BadRequestException('Booking is already cancelled');
    return this.prisma.booking.update({ where: { id }, data: { status: 'CANCELLED' }, include: { space: true } });
  }
}
