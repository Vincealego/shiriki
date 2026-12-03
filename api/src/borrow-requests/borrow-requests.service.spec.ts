import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { BorrowRequestsService } from './borrow-requests.service';
import { PrismaService } from '../prisma/prisma.service';
import { WaitlistService } from '../waitlist/waitlist.service';

describe('BorrowRequestsService', () => {
  let service: BorrowRequestsService;
  const prisma = {
    item: { findUnique: jest.fn(), update: jest.fn() },
    borrowRequest: { findFirst: jest.fn(), findUnique: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn() },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  const waitlist = {
    promote: jest.fn(),
    findActiveHold: jest.fn(),
    countActiveHolds: jest.fn(),
    markFulfilled: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.FINE_PER_DAY = '10';
    process.env.LOAN_DAYS = '14';
    prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 1, totalUnits: 1 });
    prisma.borrowRequest.findFirst.mockResolvedValue(null);
    prisma.borrowRequest.count.mockResolvedValue(0);
    prisma.borrowRequest.create.mockImplementation(({ data }) => Promise.resolve({ id: 10, ...data }));
    prisma.borrowRequest.update.mockImplementation(({ data }) => Promise.resolve({ id: 10, itemId: 1, ...data }));
    waitlist.promote.mockResolvedValue([]);
    waitlist.findActiveHold.mockResolvedValue(null);
    waitlist.countActiveHolds.mockResolvedValue(0);

    const module = await Test.createTestingModule({
      providers: [
        BorrowRequestsService,
        { provide: PrismaService, useValue: prisma },
        { provide: WaitlistService, useValue: waitlist },
      ],
    }).compile();
    service = module.get(BorrowRequestsService);
  });

  describe('create', () => {
    it('creates a request when a unit is free', async () => {
      await expect(service.create(5, 1)).resolves.toMatchObject({ userId: 5, itemId: 1 });
    });

    it('rejects a duplicate active request for the same item', async () => {
      prisma.borrowRequest.findFirst.mockResolvedValue({ id: 3, status: 'REQUESTED' });
      await expect(service.create(5, 1)).rejects.toThrow(ConflictException);
    });

    it('rejects when the member already has 5 active requests', async () => {
      prisma.borrowRequest.count.mockResolvedValue(5);
      await expect(service.create(5, 1)).rejects.toThrow(/at most 5/);
    });

    it('points the member to the waitlist when no units are available', async () => {
      prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 0 });
      await expect(service.create(5, 1)).rejects.toThrow(/waitlist/);
    });

    it('blocks taking a unit that is held for another waitlisted member', async () => {
      waitlist.countActiveHolds.mockResolvedValue(1);
      await expect(service.create(5, 1)).rejects.toThrow(/reserved/);
      expect(prisma.borrowRequest.create).not.toHaveBeenCalled();
    });

    it('lets the hold owner borrow and marks their waitlist entry fulfilled', async () => {
      waitlist.findActiveHold.mockResolvedValue({ id: 77 });
      await service.create(5, 1);
      expect(waitlist.markFulfilled).toHaveBeenCalledWith(77);
    });
  });

  describe('approve', () => {
    it('sets a due date LOAN_DAYS out and decrements available units', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue({ id: 10, itemId: 1, status: 'REQUESTED' });
      const now = new Date('2026-12-01T10:00:00Z');
      const result = await service.approve(10, now);
      expect(result.dueDate).toEqual(new Date('2026-12-15T10:00:00Z'));
      expect(prisma.item.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { availableUnits: { decrement: 1 } } });
    });

    it('refuses when no units are left', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue({ id: 10, itemId: 1, status: 'REQUESTED' });
      prisma.item.findUnique.mockResolvedValue({ id: 1, availableUnits: 0 });
      await expect(service.approve(10)).rejects.toThrow(ConflictException);
    });

    it('refuses to approve twice', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue({ id: 10, itemId: 1, status: 'APPROVED' });
      await expect(service.approve(10)).rejects.toThrow(BadRequestException);
    });
  });

  describe('reject', () => {
    it('rejects a REQUESTED loan and hands the free unit to the waitlist', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue({ id: 10, itemId: 1, status: 'REQUESTED' });
      const result = await service.reject(10);
      expect(result.status).toBe('REJECTED');
      expect(waitlist.promote).toHaveBeenCalledWith(1);
    });

    it('cannot reject a loan that is already out', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue({ id: 10, itemId: 1, status: 'APPROVED' });
      await expect(service.reject(10)).rejects.toThrow(BadRequestException);
    });
  });

  describe('findMine (overdue flags)', () => {
    it('marks a loan past its due date as overdue with a live late fee', async () => {
      (prisma.borrowRequest as any).findMany = jest.fn().mockResolvedValue([
        { id: 1, status: 'APPROVED', dueDate: new Date(Date.now() - 3 * 86_400_000), fineAmount: 0 },
        { id: 2, status: 'APPROVED', dueDate: new Date(Date.now() + 3 * 86_400_000), fineAmount: 0 },
        { id: 3, status: 'RETURNED', dueDate: new Date(Date.now() - 9 * 86_400_000), fineAmount: 50 },
      ]);
      const [late, onTime, returned] = await service.findMine(5);
      expect(late).toMatchObject({ isOverdue: true, currentFine: 30 });
      expect(onTime).toMatchObject({ isOverdue: false, currentFine: 0 });
      expect(returned).toMatchObject({ isOverdue: false, currentFine: 50 });
    });
  });

  describe('markReturned', () => {
    const loan = { id: 10, itemId: 1, status: 'APPROVED', dueDate: new Date('2026-12-10T12:00:00Z') };

    it('stores the backend-calculated fine for a late return', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(loan);
      const result = await service.markReturned(10, new Date('2026-12-13T09:00:00Z'));
      expect(result.fineAmount).toBe(30);
      expect(result.daysLate).toBe(3);
    });

    it('stores 0 for an on-time return', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(loan);
      const result = await service.markReturned(10, new Date('2026-12-09T09:00:00Z'));
      expect(result.fineAmount).toBe(0);
    });

    it('frees the unit and hands it to the next person on the waitlist', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(loan);
      waitlist.promote.mockResolvedValue([{ id: 1, userId: 42 }]);
      const result = await service.markReturned(10, new Date('2026-12-09T09:00:00Z'));
      expect(prisma.item.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { availableUnits: { increment: 1 } } });
      expect(waitlist.promote).toHaveBeenCalledWith(1, expect.any(Date));
      expect(result.waitlistNotifiedUserIds).toEqual([42]);
    });

    it('cannot return a request that was never checked out', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue({ ...loan, status: 'REQUESTED' });
      await expect(service.markReturned(10)).rejects.toThrow(BadRequestException);
    });
  });
});
