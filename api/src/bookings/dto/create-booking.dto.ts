import { IsInt, Matches } from 'class-validator';

export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export class CreateBookingDto {
  @IsInt()
  spaceId!: number;

  @Matches(DATE_REGEX, { message: 'date must be YYYY-MM-DD' })
  date!: string;

  @Matches(TIME_REGEX, { message: 'startTime must be HH:mm (24h)' })
  startTime!: string;

  @Matches(TIME_REGEX, { message: 'endTime must be HH:mm (24h)' })
  endTime!: string;
}
