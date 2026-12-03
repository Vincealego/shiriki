import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsInt } from 'class-validator';
import { WishlistService } from './wishlist.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

class AddToListDto {
  @IsInt()
  itemId!: number;
}

@Controller('wishlist')
@UseGuards(JwtAuthGuard)
export class WishlistController {
  constructor(private readonly list: WishlistService) {}

  @Get()
  findMine(@CurrentUser() user: AuthUser) {
    return this.list.findMine(user.id);
  }

  @Post()
  add(@CurrentUser() user: AuthUser, @Body() dto: AddToListDto) {
    return this.list.add(user.id, dto.itemId);
  }

  @Delete(':itemId')
  remove(@CurrentUser() user: AuthUser, @Param('itemId', ParseIntPipe) itemId: number) {
    return this.list.remove(user.id, itemId);
  }
}
