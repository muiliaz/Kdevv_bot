import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { TelegramAuthGuard } from "../common/guards/telegram-auth.guard";
import { TelegramUserId } from "../common/decorators/telegram-user-id.decorator";
import { BusinessService } from "../business/business.service";
import { NotificationService } from "../bot/notification.service";
import { BookingService } from "./booking.service";
import { AvailabilityService } from "./availability.service";
import { CreateBookingDto, GetAvailabilityDaysQuery, GetAvailabilityQuery, RescheduleBookingDto } from "./dto/booking.dto";

@Controller("booking")
@UseGuards(TelegramAuthGuard)
export class BookingController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly availabilityService: AvailabilityService,
    private readonly businessService: BusinessService,
    private readonly notificationService: NotificationService,
  ) {}

  /** Public: slots for one day, used once the client picks a date on the calendar. */
  @Get(":businessId/availability")
  getAvailability(@Param("businessId") businessId: string, @Query() query: GetAvailabilityQuery) {
    return this.availabilityService.getSlotsForDate(businessId, query.serviceId, query.date, query.excludeBookingId);
  }

  /** Public: which days in a month have any open slot, used to highlight the calendar. */
  @Get(":businessId/availability-days")
  getAvailabilityDays(@Param("businessId") businessId: string, @Query() query: GetAvailabilityDaysQuery) {
    return this.availabilityService.getAvailableDaysInMonth(businessId, query.serviceId, query.month, query.excludeBookingId);
  }

  @Post(":businessId")
  async create(
    @Param("businessId") businessId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: CreateBookingDto,
  ) {
    const business = await this.businessService.findByIdOrThrow(businessId);
    const booking = await this.bookingService.create(businessId, telegramUserId, dto);

    // Fire-and-forget: notification delivery must never delay the response to the
    // person who just booked/canceled/rescheduled — safeSend() already catches
    // and times out internally, so this promise can't reject unhandled.
    void this.notificationService.notifyBookingCreated({
      businessName: business.name,
      timezone: business.timezone,
      serviceName: booking.service.name,
      startAt: booking.startAt,
      clientName: booking.client.name,
      clientPhone: booking.client.phone,
      clientTelegramId: booking.client.telegramId,
      ownerTelegramId: business.ownerTelegramId,
    });

    return booking;
  }

  /** Admin: owner adds a booking on behalf of a client without a Telegram account. */
  @Post(":businessId/manual")
  async createManual(
    @Param("businessId") businessId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: CreateBookingDto,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    const business = await this.businessService.findByIdOrThrow(businessId);
    const booking = await this.bookingService.createManual(businessId, dto);

    // Fire-and-forget: notification delivery must never delay the response to the
    // person who just booked/canceled/rescheduled — safeSend() already catches
    // and times out internally, so this promise can't reject unhandled.
    void this.notificationService.notifyBookingCreated({
      businessName: business.name,
      timezone: business.timezone,
      serviceName: booking.service.name,
      startAt: booking.startAt,
      clientName: booking.client.name,
      clientPhone: booking.client.phone,
      clientTelegramId: booking.client.telegramId,
      ownerTelegramId: business.ownerTelegramId,
    });

    return booking;
  }

  @Get(":businessId")
  async list(
    @Param("businessId") businessId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    return this.bookingService.listInRange(businessId, new Date(from), new Date(to));
  }

  /** Client-facing: their own upcoming bookings at this business. */
  @Get(":businessId/mine")
  listMine(@Param("businessId") businessId: string, @TelegramUserId() telegramUserId: bigint) {
    return this.bookingService.listMine(businessId, telegramUserId);
  }

  /** Client-facing: cancel their own booking (ownership by Telegram id, not business membership). */
  @Post(":businessId/:bookingId/cancel-self")
  async cancelSelf(
    @Param("businessId") businessId: string,
    @Param("bookingId") bookingId: string,
    @TelegramUserId() telegramUserId: bigint,
  ) {
    const business = await this.businessService.findByIdOrThrow(businessId);
    const booking = await this.bookingService.cancelSelf(businessId, bookingId, telegramUserId);

    void this.notificationService.notifyBookingCanceled({
      businessName: business.name,
      timezone: business.timezone,
      serviceName: booking.service.name,
      startAt: booking.startAt,
      clientName: booking.client.name,
      clientPhone: booking.client.phone,
      clientTelegramId: booking.client.telegramId,
      ownerTelegramId: business.ownerTelegramId,
    });

    return booking;
  }

  @Post(":businessId/:bookingId/cancel")
  async cancel(
    @Param("businessId") businessId: string,
    @Param("bookingId") bookingId: string,
    @TelegramUserId() telegramUserId: bigint,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    const business = await this.businessService.findByIdOrThrow(businessId);
    const booking = await this.bookingService.cancel(businessId, bookingId);

    void this.notificationService.notifyBookingCanceled({
      businessName: business.name,
      timezone: business.timezone,
      serviceName: booking.service.name,
      startAt: booking.startAt,
      clientName: booking.client.name,
      clientPhone: booking.client.phone,
      clientTelegramId: booking.client.telegramId,
      ownerTelegramId: business.ownerTelegramId,
    });

    return booking;
  }

  @Patch(":businessId/:bookingId")
  async reschedule(
    @Param("businessId") businessId: string,
    @Param("bookingId") bookingId: string,
    @TelegramUserId() telegramUserId: bigint,
    @Body() dto: RescheduleBookingDto,
  ) {
    await this.businessService.assertMember(businessId, telegramUserId);
    const business = await this.businessService.findByIdOrThrow(businessId);
    const booking = await this.bookingService.reschedule(businessId, bookingId, dto.startAt);

    void this.notificationService.notifyBookingRescheduled({
      businessName: business.name,
      timezone: business.timezone,
      serviceName: booking.service.name,
      startAt: booking.startAt,
      clientName: booking.client.name,
      clientPhone: booking.client.phone,
      clientTelegramId: booking.client.telegramId,
      ownerTelegramId: business.ownerTelegramId,
    });

    return booking;
  }
}
