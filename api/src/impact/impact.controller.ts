import { Controller, Get, UseGuards } from '@nestjs/common';
import { ImpactService } from './impact.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

@Controller('impact')
export class ImpactController {
  constructor(private readonly impact: ImpactService) {}

  /** Public: the community's SDG 12 numbers. */
  @Get()
  community() {
    return this.impact.community();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: AuthUser) {
    return this.impact.forMember(user.id);
  }
}
