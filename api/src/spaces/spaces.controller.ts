import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

class CreateSpaceDto {
  @IsString() @IsNotEmpty() @MaxLength(80)
  name!: string;

  @IsOptional() @IsString() @MaxLength(500)
  description?: string;

  @IsOptional() @IsInt() @Min(1) @Max(200)
  capacity?: number;
}

@Controller('spaces')
export class SpacesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.space.findMany({ orderBy: { name: 'asc' } });
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STEWARD')
  create(@Body() dto: CreateSpaceDto) {
    return this.prisma.space.create({ data: dto });
  }
}
