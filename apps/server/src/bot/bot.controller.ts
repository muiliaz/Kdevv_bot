import { BadRequestException, Body, Controller, Headers, Post } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Update } from "grammy/types";
import { BotService } from "./bot.service";

@Controller("bot")
export class BotController {
  constructor(
    private readonly botService: BotService,
    private readonly config: ConfigService,
  ) {}

  @Post("webhook")
  async webhook(@Body() update: Update, @Headers("x-telegram-bot-api-secret-token") secretToken?: string) {
    const expectedSecret = this.config.get<string>("BOT_WEBHOOK_SECRET");
    if (expectedSecret && secretToken !== expectedSecret) {
      throw new BadRequestException("Invalid webhook secret");
    }
    await this.botService.handleUpdate(update);
    return { ok: true };
  }
}
