import { Test } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { WaitlistService } from './waitlist.service';
import { PrismaService } from '../prisma/prisma.service';

describe('WaitlistService', () => {
  let service: WaitlistService;
  const prisma = {
    item: { findUnique: jest.fn() },
    borrowRequest: { findFirst: jest.fn() },
    waitlistEntry: {
      findFirst: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(),
      update: jest.fn(), updateMany: jest.fn(), count: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    process.env.WAITLIST_HOLD_HOURS = '48';
    prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 0, totalUnits: 1 });
    prisma.borrowRequest.findFirst.mockResolvedValue(null);
    prisma.waitlistEntry.findFirst.mockResolvedValue(null);
    prisma.waitlistEntry.count.mockResolvedValue(0);
    prisma.waitlistEntry.updateMany.mockResolvedValue({ count: 0 });
    prisma.waitlistEntry.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 1, status: 'WAITING', createdAt: new Date(), ...data }),
    );
    prisma.waitlistEntry.update.mockImplementation(({ where, data }) => Promise.resolve({ id: where.id, userId: 9, ...data }));

    const module = await Test.createTestingModule({
      providers: [WaitlistService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(WaitlistService);
  });

  describe('join', () => {
    it('adds the member to the queue and reports their position', async () => {
      prisma.waitlistEntry.count
        .mockResolvedValueOnce(0) // holds checked inside promote()
        .mockResolvedValueOnce(0) // holds checked by join()
        .mockResolvedValueOnce(2); // members ahead in the queue
      const entry = await service.join(5, 1);
      expect(entry).toMatchObject({ userId: 5, itemId: 1, position: 3 });
    });

    it('refuses when a unit is available (borrow it instead)', async () => {
      prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 1 });
      await expect(service.join(5, 1)).rejects.toThrow(/available right now/);
    });

    it('refuses a duplicate entry', async () => {
      prisma.waitlistEntry.findFirst.mockResolvedValue({ id: 3, status: 'WAITING' });
      await expect(service.join(5, 1)).rejects.toThrow(/already on the waitlist/);
    });

    it('refuses if the member already has the item requested or on loan', async () => {
      prisma.borrowRequest.findFirst.mockResolvedValue({ id: 2, status: 'APPROVED' });
      await expect(service.join(5, 1)).rejects.toThrow(ConflictException);
    });
  });

  describe('promote', () => {
    const now = new Date('2026-12-02T10:00:00Z');

    it('expires holds whose reservation window has passed', async () => {
      await service.promote(1, now);
      expect(prisma.waitlistEntry.updateMany).toHaveBeenCalledWith({
        where: { itemId: 1, status: 'NOTIFIED', reservedUntil: { lt: now } },
        data: { status: 'EXPIRED' },
      });
    });

    it('notifies the first WAITING member (FIFO) when a unit is free, with a 48h hold', async () => {
      prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 1 });
      prisma.waitlistEntry.findFirst.mockResolvedValueOnce({ id: 11, userId: 9 });
      const notified = await service.promote(1, now);
      expect(prisma.waitlistEntry.findFirst).toHaveBeenCalledWith({
        where: { itemId: 1, status: 'WAITING' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      expect(notified).toHaveLength(1);
      expect(notified[0].reservedUntil).toEqual(new Date('2026-12-04T10:00:00Z'));
    });

    it('does not notify anyone if every free unit is already held', async () => {
      prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 1 });
      prisma.waitlistEntry.count.mockResolvedValue(1);
      expect(await service.promote(1, now)).toEqual([]);
      expect(prisma.waitlistEntry.update).not.toHaveBeenCalled();
    });

    it('notifies one member per free unit', async () => {
      prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 2 });
      prisma.waitlistEntry.findFirst.mockResolvedValueOnce({ id: 11 }).mockResolvedValueOnce({ id: 12 });
      expect(await service.promote(1, now)).toHaveLength(2);
    });

    it('stops when the queue is empty', async () => {
      prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 3 });
      prisma.waitlistEntry.findFirst.mockResolvedValueOnce({ id: 11 }).mockResolvedValueOnce(null);
      expect(await service.promote(1, now)).toHaveLength(1);
    });
  });

  describe('leave', () => {
    it("forbids leaving someone else's entry", async () => {
      prisma.waitlistEntry.findUnique.mockResolvedValue({ id: 1, userId: 2, status: 'WAITING', itemId: 1 });
      await expect(service.leave(5, 1)).rejects.toThrow(ForbiddenException);
    });

    it('passes the hold on to the next member when a NOTIFIED member leaves', async () => {
      prisma.waitlistEntry.findUnique.mockResolvedValue({ id: 1, userId: 5, status: 'NOTIFIED', itemId: 1 });
      const spy = jest.spyOn(service, 'promote').mockResolvedValue([]);
      await service.leave(5, 1);
      expect(spy).toHaveBeenCalledWith(1);
    });
  });
});
