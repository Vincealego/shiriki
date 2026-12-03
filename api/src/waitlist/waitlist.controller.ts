import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsInt } from 'class-validator';
import { WaitlistService } from './waitlist.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

class JoinWaitlistDto {
  @IsInt()
  itemId!: number;
}

@Controller('waitlist')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WaitlistController {
  constructor(private readonly waitlist: WaitlistService) {}

  @Post()
  join(@CurrentUser() user: AuthUser, @Body() dto: JoinWaitlistDto) {
    return this.waitlist.join(user.id, dto.itemId);
  }

  @Get('mine')
  findMine(@CurrentUser() user: AuthUser) {
    return this.waitlist.findMine(user.id);
  }

  @Get('item/:itemId')
  statusForItem(@CurrentUser() user: AuthUser, @Param('itemId', ParseIntPipe) itemId: number) {
    return this.waitlist.statusForItem(user.id, itemId);
  }

  @Get()
  @Roles('STEWARD')
  findAllActive() {
    return this.waitlist.findAllActive();
  }

  @Delete(':id')
  leave(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.waitlist.leave(user.id, id);
  }
}
