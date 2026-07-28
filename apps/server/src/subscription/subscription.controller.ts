import { Body, Controller, Param, Post, UseGuards } from "@nestjs/common";
import { TelegramAuthGuard } from "../common/guards/telegram-auth.guard";
import { TelegramUserId } from "../common/decorators/telegram-user-id.decorator";
import { BusinessService } from "../business/business.service";
import { SubscriptionService } from "./subscription.service";
import { CreateInvoiceDto } from "./dto/create-invoice.dto";

@Controller("subscription")
@UseGuards(TelegramAuthGuard)
export class SubscriptionController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly businessService: BusinessService,
  ) {}

  @Post(":businessId/invoice")
  async createInvoice(
    @Param("businessId") businessId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: CreateInvoiceDto,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    const url = await this.subscriptionService.createUpgradeInvoiceLink(businessId, dto.tariff);
    return { url };
  }
}
