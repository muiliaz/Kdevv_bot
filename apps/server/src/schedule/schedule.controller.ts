import { Body, Controller, Delete, Get, Param, Put, Post, UseGuards } from "@nestjs/common";
import { TelegramAuthGuard } from "../common/guards/telegram-auth.guard";
import { TelegramUserId } from "../common/decorators/telegram-user-id.decorator";
import { BusinessService } from "../business/business.service";
import { ScheduleService } from "./schedule.service";
import { CreateScheduleExceptionDto, ReplaceScheduleDto } from "./dto/schedule.dto";

@Controller("schedule")
@UseGuards(TelegramAuthGuard)
export class ScheduleController {
  constructor(
    private readonly scheduleService: ScheduleService,
    private readonly businessService: BusinessService,
  ) {}

  @Get(":businessId")
  async get(@Param("businessId") businessId: string, @TelegramUserId() telegramUserId: bigint) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.scheduleService.getSchedule(businessId);
  }

  @Put(":businessId/slots")
  async replaceSlots(
    @Param("businessId") businessId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: ReplaceScheduleDto,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.scheduleService.replaceSlots(businessId, dto);
  }

  @Post(":businessId/exceptions")
  async createException(
    @Param("businessId") businessId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: CreateScheduleExceptionDto,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.scheduleService.createException(businessId, dto);
  }

  @Delete(":businessId/exceptions/:exceptionId")
  async removeException(
    @Param("businessId") businessId: string,
    @Param("exceptionId") exceptionId: string,
    @TelegramUserId() telegramUserId: bigint,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.scheduleService.removeException(businessId, exceptionId);
  }
}
