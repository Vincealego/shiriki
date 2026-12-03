import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { QueryItemsDto } from './dto/query-items.dto';

@Injectable()
export class ItemsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Search filtering AND pagination in one method (the classic merge-conflict example from the lesson notes). */
  async findAll(query: QueryItemsDto) {
    const where: Prisma.ItemWhereInput = {};
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { brand: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { assetTag: { contains: term, mode: 'insensitive' } },
      ];
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.available) where.availableUnits = { gt: 0 };

    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.item.findMany({
        where,
        include: { category: true },
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.item.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  }

  async findOne(id: number) {
    const item = await this.prisma.item.findUnique({
      where: { id },
      include: {
        category: true,
        _count: { select: { waitlist: { where: { status: { in: ['WAITING', 'NOTIFIED'] } } } } },
      },
    });
    if (!item) throw new NotFoundException(`Item ${id} not found`);
    const { _count, ...rest } = item;
    return { ...rest, waitlistCount: _count.waitlist };
  }

  create(dto: CreateItemDto) {
    const units = dto.totalUnits ?? 1;
    return this.prisma.item.create({
      data: { ...dto, totalUnits: units, availableUnits: units },
      include: { category: true },
    });
  }

  async update(id: number, dto: UpdateItemDto) {
    const item = await this.prisma.item.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Item ${id} not found`);

    const data: Prisma.ItemUncheckedUpdateInput = { ...dto };
    if (dto.totalUnits !== undefined) {
      // Keep availableUnits consistent: units currently on loan stay on loan.
      const onLoan = item.totalUnits - item.availableUnits;
      if (dto.totalUnits < onLoan) {
        throw new BadRequestException(`Cannot set totalUnits below the ${onLoan} units currently on loan`);
      }
      data.availableUnits = dto.totalUnits - onLoan;
    }
    return this.prisma.item.update({ where: { id }, data, include: { category: true } });
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prisma.item.delete({ where: { id } });
    return { deleted: true };
  }
}
