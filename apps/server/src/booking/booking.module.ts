import { Module } from "@nestjs/common";
import { BusinessModule } from "../business/business.module";
import { BotModule } from "../bot/bot.module";
import { CalendarIntegrationModule } from "../calendar-integration/calendar-integration.module";
import { AutomationModule } from "../automation/automation.module";
import { BookingController } from "./booking.controller";
import { BookingService } from "./booking.service";
import { AvailabilityService } from "./availability.service";

@Module({
  imports: [BusinessModule, BotModule, CalendarIntegrationModule, AutomationModule],
  controllers: [BookingController],
  providers: [BookingService, AvailabilityService],
})
export class BookingModule {}
