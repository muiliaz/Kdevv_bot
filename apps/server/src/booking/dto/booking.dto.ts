import { IsDateString, IsISO8601, IsOptional, IsString, IsUUID, MinLength } from "class-validator";

export class GetAvailabilityQuery {
  @IsUUID()
  serviceId!: string;

  @IsDateString()
  date!: string;

  /** Admin rescheduling a booking: don't let that booking block its own former slot. */
  @IsOptional()
  @IsUUID()
  excludeBookingId?: string;
}

export class GetAvailabilityDaysQuery {
  @IsUUID()
  serviceId!: string;

  @IsString()
  month!: string; // "YYYY-MM"

  @IsOptional()
  @IsUUID()
  excludeBookingId?: string;
}

export class CreateBookingDto {
  @IsUUID()
  serviceId!: string;

  @IsISO8601()
  startAt!: string;

  @IsString()
  @MinLength(1)
  clientName!: string;

  @IsString()
  @MinLength(5)
  clientPhone!: string;
}

export class RescheduleBookingDto {
  @IsISO8601()
  startAt!: string;
}
