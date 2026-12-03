import {
  BadRequestException, ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import { BorrowRequest, BorrowStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WaitlistService } from '../waitlist/waitlist.service';
import { calculateFine, DEFAULT_FINE_PER_DAY } from './fine.util';
import { addDays } from '../common/date.util';

export const MAX_ACTIVE_LOANS = 5;

const include = {
  item: { select: { id: true, name: true, brand: true, imageUrl: true } },
  user: { select: { id: true, name: true, email: true } },
};

@Injectable()
export class BorrowRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly waitlist: WaitlistService,
  ) {}

  private get finePerDay() {
    const v = Number(process.env.FINE_PER_DAY);
    return Number.isFinite(v) && v >= 0 && process.env.FINE_PER_DAY ? v : DEFAULT_FINE_PER_DAY;
  }

  private get loanDays() {
    return Number(process.env.LOAN_DAYS) || 7;
  }

  /** Adds live overdue info for items still out, so the UI can warn before the item comes back. */
  private withOverdue<T extends BorrowRequest>(r: T, now = new Date()) {
    if (r.status !== 'APPROVED' || !r.dueDate) return { ...r, isOverdue: false, currentFine: r.fineAmount };
    const { daysLate, amount } = calculateFine(r.dueDate, now, this.finePerDay);
    return { ...r, isOverdue: daysLate > 0, currentFine: amount };
  }

  async create(userId: number, itemId: number) {
    const item = await this.prisma.item.findUnique({ where: { id: itemId } });
    if (!item) throw new NotFoundException(`Item ${itemId} not found`);

    const duplicate = await this.prisma.borrowRequest.findFirst({
      where: { userId, itemId, status: { in: ['REQUESTED', 'APPROVED'] } },
    });
    if (duplicate) throw new ConflictException('You already have an active request for this item');

    const activeCount = await this.prisma.borrowRequest.count({
      where: { userId, status: { in: ['REQUESTED', 'APPROVED'] } },
    });
    if (activeCount >= MAX_ACTIVE_LOANS) {
      throw new ConflictException(`You can have at most ${MAX_ACTIVE_LOANS} active borrow requests`);
    }

    if (item.availableUnits <= 0) {
      throw new ConflictException('None available right now - join the waitlist to be notified');
    }

    // Waitlist holds: units held for other members can't be taken.
    await this.waitlist.promote(itemId);
    const myHold = await this.waitlist.findActiveHold(userId, itemId);
    const othersHolds = await this.waitlist.countActiveHolds(itemId, new Date(), userId);
    if (!myHold && item.availableUnits - othersHolds <= 0) {
      throw new ConflictException('The remaining units are reserved for members on the waitlist');
    }

    const request = await this.prisma.borrowRequest.create({ data: { userId, itemId }, include });
    if (myHold) await this.waitlist.markFulfilled(myHold.id);
    return request;
  }

  async findMine(userId: number) {
    const rows = await this.prisma.borrowRequest.findMany({
      where: { userId },
      include,
      orderBy: { requestedAt: 'desc' },
    });
    return rows.map((r) => this.withOverdue(r));
  }

  async findAll(status?: BorrowStatus) {
    const rows = await this.prisma.borrowRequest.findMany({
      where: status ? { status } : {},
      include,
      orderBy: { requestedAt: 'desc' },
    });
    return rows.map((r) => this.withOverdue(r));
  }

  private async getOr404(id: number) {
    const r = await this.prisma.borrowRequest.findUnique({ where: { id } });
    if (!r) throw new NotFoundException(`Borrow request ${id} not found`);
    return r;
  }

  async approve(id: number, now: Date = new Date()) {
    const r = await this.getOr404(id);
    if (r.status !== 'REQUESTED') throw new BadRequestException(`Cannot approve a ${r.status} request`);

    const item = await this.prisma.item.findUnique({ where: { id: r.itemId } });
    if (!item || item.availableUnits <= 0) throw new ConflictException('No units of this item are available');

    const [, updated] = await this.prisma.$transaction([
      this.prisma.item.update({ where: { id: r.itemId }, data: { availableUnits: { decrement: 1 } } }),
      this.prisma.borrowRequest.update({
        where: { id },
        data: { status: 'APPROVED', approvedAt: now, dueDate: addDays(now, this.loanDays) },
        include,
      }),
    ]);
    return this.withOverdue(updated, now);
  }

  async reject(id: number) {
    const r = await this.getOr404(id);
    if (r.status !== 'REQUESTED') throw new BadRequestException(`Cannot reject a ${r.status} request`);
    const updated = await this.prisma.borrowRequest.update({ where: { id }, data: { status: 'REJECTED' }, include });
    await this.waitlist.promote(r.itemId);
    return updated;
  }

  async markReturned(id: number, returnedAt: Date = new Date()) {
    const r = await this.getOr404(id);
    if (r.status !== 'APPROVED' || !r.dueDate) {
      throw new BadRequestException(`Only APPROVED (checked-out) requests can be returned; this one is ${r.status}`);
    }
    const { amount, daysLate } = calculateFine(r.dueDate, returnedAt, this.finePerDay);

    const [, updated] = await this.prisma.$transaction([
      this.prisma.item.update({ where: { id: r.itemId }, data: { availableUnits: { increment: 1 } } }),
      this.prisma.borrowRequest.update({
        where: { id },
        data: { status: 'RETURNED', returnedAt, fineAmount: amount },
        include,
      }),
    ]);

    // The returned unit goes to the next member on the waitlist (if any).
    const notified = await this.waitlist.promote(r.itemId, returnedAt);
    return { ...updated, daysLate, waitlistNotifiedUserIds: notified.map((n) => n.userId) };
  }
}
