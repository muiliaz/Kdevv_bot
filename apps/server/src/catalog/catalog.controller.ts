import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { TelegramAuthGuard } from "../common/guards/telegram-auth.guard";
import { TelegramUserId } from "../common/decorators/telegram-user-id.decorator";
import { BusinessService } from "../business/business.service";
import { CatalogService } from "./catalog.service";
import { UpsertServiceDto } from "./dto/upsert-service.dto";

@Controller("catalog")
@UseGuards(TelegramAuthGuard)
export class CatalogController {
  constructor(
    private readonly catalogService: CatalogService,
    private readonly businessService: BusinessService,
  ) {}

  /** Public: active services shown to a client during booking. */
  @Get(":businessId")
  listActive(@Param("businessId") businessId: string) {
    return this.catalogService.listActive(businessId);
  }

  @Get(":businessId/admin")
  async listAll(@Param("businessId") businessId: string, @TelegramUserId() telegramUserId: bigint) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.catalogService.listAll(businessId);
  }

  @Post(":businessId")
  async create(
    @Param("businessId") businessId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: UpsertServiceDto,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.catalogService.create(businessId, dto);
  }

  @Patch(":businessId/:serviceId")
  async update(
    @Param("businessId") businessId: string,
    @Param("serviceId") serviceId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: UpsertServiceDto,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.catalogService.update(businessId, serviceId, dto);
  }

  @Delete(":businessId/:serviceId")
  async remove(
    @Param("businessId") businessId: string,
    @Param("serviceId") serviceId: string,
    @TelegramUserId() telegramUserId: bigint,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.catalogService.remove(businessId, serviceId);
  }
}
