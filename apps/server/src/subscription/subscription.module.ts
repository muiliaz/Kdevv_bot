import { Module } from "@nestjs/common";
import { BusinessModule } from "../business/business.module";
import { BotModule } from "../bot/bot.module";
import { SubscriptionController } from "./subscription.controller";
import { SubscriptionService } from "./subscription.service";
import { SubscriptionExpiryService } from "./subscription-expiry.service";

@Module({
  imports: [BusinessModule, BotModule],
  controllers: [SubscriptionController],
  providers: [SubscriptionService, SubscriptionExpiryService],
})
export class SubscriptionModule {}
