import { Type } from "class-transformer";
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsInt, IsOptional, IsString, Matches, Max, Min, ValidateNested } from "class-validator";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class ScheduleSlotInput {
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @IsString()
  @Matches(TIME_PATTERN, { message: "startTime must be HH:mm" })
  startTime!: string;

  @IsString()
  @Matches(TIME_PATTERN, { message: "endTime must be HH:mm" })
  endTime!: string;
}

export class ReplaceScheduleDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ScheduleSlotInput)
  slots!: ScheduleSlotInput[];
}

export class CreateScheduleExceptionDto {
  @IsDateString()
  date!: string;

  @IsBoolean()
  isClosed!: boolean;

  @IsOptional()
  @IsString()
  @Matches(TIME_PATTERN)
  customStartTime?: string;

  @IsOptional()
  @IsString()
  @Matches(TIME_PATTERN)
  customEndTime?: string;
}
