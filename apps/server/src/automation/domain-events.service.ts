import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { DomainEventType } from "@kbot/shared";
import { PrismaService } from "../prisma/prisma.service";

/**
 * [Enterprise] Outbox доменных событий. BookingService зовёт emit() при
 * создании/отмене записи. Сейчас события просто складываются в таблицу —
 * будущий AutomationModule сможет их читать (polling или LISTEN/NOTIFY) и
 * прогонять через кастомные хендлеры (webhook в CRM, отчёты и т.д.),
 * не изменяя код бронирования.
 */
@Injectable()
export class DomainEventsService {
  constructor(private readonly prisma: PrismaService) {}

  emit(businessId: string, type: DomainEventType, payload: Record<string, unknown>) {
    return this.prisma.domainEvent.create({
      data: { businessId, type, payload: payload as Prisma.InputJsonValue },
    });
  }
}
