import {
  BadRequestException, Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { CreateBookingDto, DATE_REGEX } from './dto/create-booking.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto) {
    return this.bookings.create(user.id, dto);
  }

  @Get('mine')
  findMine(@CurrentUser() user: AuthUser) {
    return this.bookings.findMine(user.id);
  }

  @Get('all')
  @Roles('STEWARD')
  findAll(@Query('date') date?: string) {
    return this.bookings.findAll(date);
  }

  /** GET /bookings/space/1?from=2026-12-07&to=2026-12-13 */
  @Get('space/:spaceId')
  findForSpace(
    @Param('spaceId', ParseIntPipe) spaceId: number,
    @Query('from') from: string,
    @Query('to') to?: string,
  ) {
    if (!from || !DATE_REGEX.test(from) || (to && !DATE_REGEX.test(to))) {
      throw new BadRequestException('from (and optional to) must be YYYY-MM-DD');
    }
    return this.bookings.findForSpace(spaceId, from, to ?? from);
  }

  @Patch(':id/cancel')
  cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.bookings.cancel(id, user);
  }
}
