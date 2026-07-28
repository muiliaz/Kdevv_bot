import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { TelegramAuthGuard } from "../common/guards/telegram-auth.guard";
import { TelegramUserId } from "../common/decorators/telegram-user-id.decorator";
import { BusinessService } from "./business.service";
import { CreateBusinessDto } from "./dto/create-business.dto";
import { SetBufferDto } from "./dto/set-buffer.dto";

@Controller("business")
@UseGuards(TelegramAuthGuard)
export class BusinessController {
  constructor(private readonly businessService: BusinessService) {}

  @Post()
  create(@TelegramUserId() telegramUserId: bigint, @Body() dto: CreateBusinessDto) {
    return this.businessService.create(telegramUserId, dto);
  }

  @Get("mine")
  findMine(@TelegramUserId() telegramUserId: bigint) {
    return this.businessService.findMine(telegramUserId);
  }

  @Get("client-mine")
  findClientOf(@TelegramUserId() telegramUserId: bigint) {
    return this.businessService.findClientOf(telegramUserId);
  }

  @Get("by-slug/:slug")
  findBySlug(@Param("slug") slug: string) {
    return this.businessService.findBySlugPublic(slug);
  }

  @Patch(":businessId/buffer")
  async setBuffer(
    @Param("businessId") businessId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: SetBufferDto,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.businessService.setBufferMinutes(businessId, dto.bufferMinutes);
  }
}
