import { IsString, Matches, MaxLength, MinLength } from "class-validator";

export class CreateBusinessDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsString()
  @Matches(/^[a-z0-9-]{3,50}$/, {
    message: "slug must contain only lowercase letters, digits and hyphens (3-50 chars)",
  })
  slug!: string;

  @IsString()
  @MinLength(1)
  timezone!: string;
}
