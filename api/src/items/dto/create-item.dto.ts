import { Type } from 'class-transformer';
import {
  IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, IsUrl, Matches, Max, MaxLength, Min,
} from 'class-validator';
import { ItemCondition } from '@prisma/client';

export class CreateItemDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  name!: string;

  @IsOptional() @IsString() @MaxLength(80)
  brand?: string;

  /** Physical label stuck on the item, format SHR-XXX-000 (e.g. SHR-PWR-001). */
  @Matches(/^SHR-[A-Z]{3}-\d{3}$/, { message: 'assetTag must look like SHR-PWR-001' })
  assetTag!: string;

  @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @IsOptional() @IsUrl()
  imageUrl?: string;

  @IsOptional() @IsEnum(ItemCondition)
  condition?: ItemCondition;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(10_000_000)
  replacementValue?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(10_000)
  co2PerLoanKg?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  totalUnits?: number;

  @IsOptional() @Type(() => Number) @IsInt()
  categoryId?: number;
}
