import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { PrismaService } from '../prisma/prisma.service';

const TODAY = '2026-12-02';
const base = { spaceId: 1, date: '2026-12-10', startTime: '10:00', endTime: '11:00' };

describe('BookingsService', () => {
  let service: BookingsService;
  const prisma = {
    space: { findUnique: jest.fn() },
    booking: { findFirst: jest.fn(), create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.space.findUnique.mockResolvedValue({ id: 1, name: 'Room A' });
    prisma.booking.findFirst.mockResolvedValue(null);
    prisma.booking.create.mockImplementation(({ data }) => Promise.resolve({ id: 99, ...data }));
    const module = await Test.createTestingModule({
      providers: [BookingsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(BookingsService);
  });

  describe('conflict check', () => {
    it('rejects a booking that overlaps an existing confirmed booking', async () => {
      prisma.booking.findFirst.mockResolvedValue({ id: 5, startTime: '10:30', endTime: '11:30' });
      await expect(service.create(7, base, TODAY)).rejects.toThrow(ConflictException);
      expect(prisma.booking.create).not.toHaveBeenCalled();
    });

    it('queries with the correct overlap condition (start < newEnd AND end > newStart)', async () => {
      await service.create(7, base, TODAY);
      expect(prisma.booking.findFirst).toHaveBeenCalledWith({
        where: {
          spaceId: 1,
          date: '2026-12-10',
          status: 'CONFIRMED',
          startTime: { lt: '11:00' },
          endTime: { gt: '10:00' },
        },
      });
    });

    it('ignores cancelled bookings (only CONFIRMED ones block)', async () => {
      await service.create(7, base, TODAY);
      expect(prisma.booking.findFirst.mock.calls[0][0].where.status).toBe('CONFIRMED');
    });

    it('creates the booking when no conflict exists', async () => {
      const result = await service.create(7, base, TODAY);
      expect(result).toMatchObject({ id: 99, userId: 7, spaceId: 1 });
    });
  });

  describe('window validation', () => {
    it.each([
      ['end before start', { startTime: '11:00', endTime: '10:00' }],
      ['zero-length', { startTime: '10:00', endTime: '10:00' }],
      ['before opening', { startTime: '07:00', endTime: '09:00' }],
      ['after closing', { startTime: '19:00', endTime: '21:00' }],
      ['longer than 4 hours', { startTime: '08:00', endTime: '12:30' }],
      ['in the past', { date: '2026-11-30' }],
    ])('rejects %s', async (_label, override) => {
      await expect(service.create(7, { ...base, ...override }, TODAY)).rejects.toThrow(BadRequestException);
      expect(prisma.booking.create).not.toHaveBeenCalled();
    });

    it('allows exactly 4 hours', async () => {
      await expect(service.create(7, { ...base, startTime: '08:00', endTime: '12:00' }, TODAY)).resolves.toBeDefined();
    });

    it('404s for an unknown space', async () => {
      prisma.space.findUnique.mockResolvedValue(null);
      await expect(service.create(7, base, TODAY)).rejects.toThrow(NotFoundException);
    });
  });

  describe('cancel', () => {
    it("forbids cancelling someone else's booking", async () => {
      prisma.booking.findUnique.mockResolvedValue({ id: 1, userId: 2, status: 'CONFIRMED' });
      await expect(service.cancel(1, { id: 3, email: 'x', role: 'MEMBER' })).rejects.toThrow(ForbiddenException);
    });

    it('lets a steward cancel any booking', async () => {
      prisma.booking.findUnique.mockResolvedValue({ id: 1, userId: 2, status: 'CONFIRMED' });
      prisma.booking.update.mockResolvedValue({ id: 1, status: 'CANCELLED' });
      await expect(service.cancel(1, { id: 3, email: 'x', role: 'STEWARD' })).resolves.toMatchObject({ status: 'CANCELLED' });
    });
  });
});
