import { IsInt, Max, Min } from "class-validator";

export class SetBufferDto {
  @IsInt()
  @Min(0)
  @Max(120)
  bufferMinutes!: number;
}
