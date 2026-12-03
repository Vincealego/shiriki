import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  findMine(userId: number) {
    return this.prisma.wishlistItem.findMany({
      where: { userId },
      include: { item: { include: { category: true } } },
      orderBy: { addedAt: 'desc' },
    });
  }

  async add(userId: number, itemId: number) {
    const item = await this.prisma.item.findUnique({ where: { id: itemId } });
    if (!item) throw new NotFoundException(`Item ${itemId} not found`);
    // upsert makes "add" idempotent - clicking twice never errors or duplicates.
    return this.prisma.wishlistItem.upsert({
      where: { userId_itemId: { userId, itemId } },
      update: {},
      create: { userId, itemId },
      include: { item: { include: { category: true } } },
    });
  }

  async remove(userId: number, itemId: number) {
    await this.prisma.wishlistItem.deleteMany({ where: { userId, itemId } });
    return { removed: true };
  }
}
