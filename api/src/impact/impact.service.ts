import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { computeImpact } from './impact.util';

const loanSelect = {
  status: true,
  item: { select: { co2PerLoanKg: true, replacementValue: true } },
} as const;

@Injectable()
export class ImpactService {
  constructor(private readonly prisma: PrismaService) {}

  /** Community-wide numbers for the home page impact strip and the steward dashboard. */
  async community() {
    const [loans, members, units, grouped] = await Promise.all([
      this.prisma.borrowRequest.findMany({
        where: { status: { in: ['APPROVED', 'RETURNED'] } },
        select: loanSelect,
      }),
      this.prisma.user.count({ where: { role: 'MEMBER' } }),
      this.prisma.item.aggregate({ _sum: { totalUnits: true } }),
      this.prisma.borrowRequest.groupBy({
        by: ['itemId'],
        where: { status: { in: ['APPROVED', 'RETURNED'] } },
        _count: { _all: true },
        orderBy: { _count: { itemId: 'desc' } },
        take: 5,
      }),
    ]);

    const items = await this.prisma.item.findMany({
      where: { id: { in: grouped.map((g) => g.itemId) } },
      select: { id: true, name: true },
    });
    const nameOf = new Map(items.map((i) => [i.id, i.name]));

    return {
      ...computeImpact(loans),
      members,
      itemsShared: units._sum.totalUnits ?? 0,
      mostBorrowed: grouped.map((g) => ({ itemId: g.itemId, name: nameOf.get(g.itemId) ?? '', loans: g._count._all })),
    };
  }

  /** "Your impact" for one member. */
  async forMember(userId: number) {
    const loans = await this.prisma.borrowRequest.findMany({ where: { userId }, select: loanSelect });
    return computeImpact(loans);
  }
}
