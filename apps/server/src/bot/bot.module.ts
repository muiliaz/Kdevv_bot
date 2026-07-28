import { Module } from "@nestjs/common";
import { AutomationModule } from "../automation/automation.module";
import { BotController } from "./bot.controller";
import { BotService } from "./bot.service";
import { NotificationService } from "./notification.service";

@Module({
  imports: [AutomationModule],
  controllers: [BotController],
  providers: [BotService, NotificationService],
  exports: [BotService, NotificationService],
})
export class BotModule {}
