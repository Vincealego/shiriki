import {
  ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { WaitlistEntry } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * ADVANCED FEATURE - Waitlist for high-demand items.
 *
 * Lifecycle of an entry:
 *   WAITING --(unit frees up)--> NOTIFIED --(member requests it)--> FULFILLED
 *      |                            |--(hold window passes)--> EXPIRED  (next in line is notified)
 *      '--(member leaves)--> CANCELLED <--'
 *
 * A NOTIFIED entry "holds" one available unit: other members cannot request
 * that unit until the hold is fulfilled or expires.
 */
@Injectable()
export class WaitlistService {
  constructor(private readonly prisma: PrismaService) {}

  get holdHours(): number {
    return Number(process.env.WAITLIST_HOLD_HOURS) || 48;
  }

  async join(userId: number, itemId: number) {
    const item = await this.prisma.item.findUnique({ where: { id: itemId } });
    if (!item) throw new NotFoundException(`Item ${itemId} not found`);

    await this.promote(itemId);
    const activeHolds = await this.countActiveHolds(itemId);
    if (item.availableUnits - activeHolds > 0) {
      throw new ConflictException('This item is available right now - request to borrow it instead');
    }

    const activeBorrow = await this.prisma.borrowRequest.findFirst({
      where: { userId, itemId, status: { in: ['REQUESTED', 'APPROVED'] } },
    });
    if (activeBorrow) throw new ConflictException('You already have an active borrow request for this item');

    const existing = await this.prisma.waitlistEntry.findFirst({
      where: { userId, itemId, status: { in: ['WAITING', 'NOTIFIED'] } },
    });
    if (existing) throw new ConflictException('You are already on the waitlist for this item');

    const entry = await this.prisma.waitlistEntry.create({ data: { userId, itemId } });
    return { ...entry, position: await this.positionOf(entry) };
  }

  async leave(userId: number, entryId: number) {
    const entry = await this.prisma.waitlistEntry.findUnique({ where: { id: entryId } });
    if (!entry) throw new NotFoundException(`Waitlist entry ${entryId} not found`);
    if (entry.userId !== userId) throw new ForbiddenException('You can only leave your own waitlist entries');
    if (entry.status !== 'WAITING' && entry.status !== 'NOTIFIED') {
      throw new ConflictException(`Entry is already ${entry.status.toLowerCase()}`);
    }
    const updated = await this.prisma.waitlistEntry.update({
      where: { id: entryId },
      data: { status: 'CANCELLED' },
    });
    // Giving up a hold frees the unit for the next person in line.
    if (entry.status === 'NOTIFIED') await this.promote(entry.itemId);
    return updated;
  }

  /**
   * Expire stale holds, then hand every unheld available unit to the next WAITING member (FIFO).
   * Called after a return/rejection and lazily before any waitlist read, so expiry needs no cron job
   * (important on free hosting tiers that sleep).
   * Returns the entries that were just notified.
   */
  async promote(itemId: number, now: Date = new Date()): Promise<WaitlistEntry[]> {
    await this.prisma.waitlistEntry.updateMany({
      where: { itemId, status: 'NOTIFIED', reservedUntil: { lt: now } },
      data: { status: 'EXPIRED' },
    });

    const item = await this.prisma.item.findUnique({ where: { id: itemId } });
    if (!item) return [];

    let free = item.availableUnits - (await this.countActiveHolds(itemId, now));
    const notified: WaitlistEntry[] = [];
    while (free > 0) {
      const next = await this.prisma.waitlistEntry.findFirst({
        where: { itemId, status: 'WAITING' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      if (!next) break;
      notified.push(
        await this.prisma.waitlistEntry.update({
          where: { id: next.id },
          data: {
            status: 'NOTIFIED',
            notifiedAt: now,
            reservedUntil: new Date(now.getTime() + this.holdHours * 60 * 60 * 1000),
          },
        }),
      );
      free--;
    }
    return notified;
  }

  countActiveHolds(itemId: number, now: Date = new Date(), excludeUserId?: number) {
    return this.prisma.waitlistEntry.count({
      where: {
        itemId,
        status: 'NOTIFIED',
        reservedUntil: { gte: now },
        ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
      },
    });
  }

  /** The caller's active hold on this item, if any. */
  findActiveHold(userId: number, itemId: number, now: Date = new Date()) {
    return this.prisma.waitlistEntry.findFirst({
      where: { userId, itemId, status: 'NOTIFIED', reservedUntil: { gte: now } },
    });
  }

  markFulfilled(entryId: number) {
    return this.prisma.waitlistEntry.update({ where: { id: entryId }, data: { status: 'FULFILLED' } });
  }

  async positionOf(entry: Pick<WaitlistEntry, 'id' | 'itemId' | 'createdAt' | 'status'>): Promise<number | null> {
    if (entry.status !== 'WAITING') return null;
    const ahead = await this.prisma.waitlistEntry.count({
      where: {
        itemId: entry.itemId,
        status: 'WAITING',
        OR: [{ createdAt: { lt: entry.createdAt } }, { createdAt: entry.createdAt, id: { lt: entry.id } }],
      },
    });
    return ahead + 1;
  }

  async findMine(userId: number) {
    const active = await this.prisma.waitlistEntry.findMany({
      where: { userId, status: { in: ['WAITING', 'NOTIFIED'] } },
      select: { itemId: true },
    });
    for (const itemId of new Set(active.map((e) => e.itemId))) await this.promote(itemId);

    const entries = await this.prisma.waitlistEntry.findMany({
      where: { userId },
      include: { item: { include: { category: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return Promise.all(entries.map(async (e) => ({ ...e, position: await this.positionOf(e) })));
  }

  /** What the item detail page needs: queue length + my place in it. */
  async statusForItem(userId: number, itemId: number) {
    await this.promote(itemId);
    const [queueLength, mine] = await Promise.all([
      this.prisma.waitlistEntry.count({ where: { itemId, status: 'WAITING' } }),
      this.prisma.waitlistEntry.findFirst({
        where: { userId, itemId, status: { in: ['WAITING', 'NOTIFIED'] } },
      }),
    ]);
    return { queueLength, entry: mine ? { ...mine, position: await this.positionOf(mine) } : null };
  }

  /** Steward view: every active queue, oldest first. */
  findAllActive() {
    return this.prisma.waitlistEntry.findMany({
      where: { status: { in: ['WAITING', 'NOTIFIED'] } },
      include: {
        item: { select: { id: true, name: true, brand: true, availableUnits: true, totalUnits: true } },
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ itemId: 'asc' }, { createdAt: 'asc' }],
    });
  }
}
