import { IsIn } from "class-validator";

export class CreateInvoiceDto {
  @IsIn(["pro"])
  tariff!: "pro";
}
