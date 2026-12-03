import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { ItemsModule } from './items/items.module';
import { CategoriesModule } from './categories/categories.module';
import { WishlistModule } from './wishlist/wishlist.module';
import { BorrowRequestsModule } from './borrow-requests/borrow-requests.module';
import { SpacesModule } from './spaces/spaces.module';
import { BookingsModule } from './bookings/bookings.module';
import { WaitlistModule } from './waitlist/waitlist.module';
import { ImpactModule } from './impact/impact.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ItemsModule,
    CategoriesModule,
    WishlistModule,
    WaitlistModule,
    BorrowRequestsModule,
    SpacesModule,
    BookingsModule,
    ImpactModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
