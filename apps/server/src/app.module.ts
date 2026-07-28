import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { ScheduleModule as NestCronModule } from "@nestjs/schedule";
import { PrismaModule } from "./prisma/prisma.module";
import { BusinessModule } from "./business/business.module";
import { CatalogModule } from "./catalog/catalog.module";
import { ScheduleModule } from "./schedule/schedule.module";
import { BookingModule } from "./booking/booking.module";
import { BotModule } from "./bot/bot.module";
import { CalendarIntegrationModule } from "./calendar-integration/calendar-integration.module";
import { AutomationModule } from "./automation/automation.module";
import { SubscriptionModule } from "./subscription/subscription.module";
import { HealthModule } from "./health/health.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Generous default (Mini App polling + normal use shouldn't ever hit this);
    // exists to blunt scripted abuse, not to throttle real users.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    NestCronModule.forRoot(),
    PrismaModule,
    BusinessModule,
    CatalogModule,
    ScheduleModule,
    BookingModule,
    BotModule,
    CalendarIntegrationModule,
    AutomationModule,
    SubscriptionModule,
    HealthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
