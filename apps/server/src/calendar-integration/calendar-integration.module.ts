import { Module } from "@nestjs/common";
import { BusinessModule } from "../business/business.module";
import { BotModule } from "../bot/bot.module";
import { CALENDAR_PROVIDER } from "./calendar-provider.interface";
import { GoogleCalendarProvider } from "./google-calendar.provider";
import { CalendarIntegrationController } from "./calendar-integration.controller";
import { CalendarIntegrationCallbackController } from "./calendar-integration-callback.controller";

@Module({
  imports: [BusinessModule, BotModule],
  controllers: [CalendarIntegrationController, CalendarIntegrationCallbackController],
  providers: [{ provide: CALENDAR_PROVIDER, useClass: GoogleCalendarProvider }],
  exports: [CALENDAR_PROVIDER],
})
export class CalendarIntegrationModule {}
