import {
  Body, Controller, Get, Param, ParseEnumPipe, ParseIntPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { BorrowStatus } from '@prisma/client';
import { IsInt } from 'class-validator';
import { BorrowRequestsService } from './borrow-requests.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

class CreateBorrowRequestDto {
  @IsInt()
  itemId!: number;
}

@Controller('borrow-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BorrowRequestsController {
  constructor(private readonly service: BorrowRequestsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBorrowRequestDto) {
    return this.service.create(user.id, dto.itemId);
  }

  @Get('mine')
  findMine(@CurrentUser() user: AuthUser) {
    return this.service.findMine(user.id);
  }

  @Get()
  @Roles('STEWARD')
  findAll(@Query('status', new ParseEnumPipe(BorrowStatus, { optional: true })) status?: BorrowStatus) {
    return this.service.findAll(status);
  }

  @Patch(':id/approve')
  @Roles('STEWARD')
  approve(@Param('id', ParseIntPipe) id: number) {
    return this.service.approve(id);
  }

  @Patch(':id/reject')
  @Roles('STEWARD')
  reject(@Param('id', ParseIntPipe) id: number) {
    return this.service.reject(id);
  }

  @Patch(':id/return')
  @Roles('STEWARD')
  markReturned(@Param('id', ParseIntPipe) id: number) {
    return this.service.markReturned(id);
  }
}
