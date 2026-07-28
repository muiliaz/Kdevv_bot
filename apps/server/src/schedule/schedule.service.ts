import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { CreateScheduleExceptionDto, ReplaceScheduleDto } from "./dto/schedule.dto";

@Injectable()
export class ScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  async getSchedule(businessId: string) {
    const [slots, exceptions] = await Promise.all([
      this.prisma.scheduleSlot.findMany({ where: { businessId }, orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }] }),
      this.prisma.scheduleException.findMany({ where: { businessId }, orderBy: { date: "asc" } }),
    ]);
    return { slots, exceptions };
  }

  /** Owner submits the whole week at once; simplest mental model for the admin UI. */
  async replaceSlots(businessId: string, dto: ReplaceScheduleDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.scheduleSlot.deleteMany({ where: { businessId } });
      if (dto.slots.length === 0) return [];
      await tx.scheduleSlot.createMany({
        data: dto.slots.map((slot) => ({ businessId, ...slot })),
      });
      return tx.scheduleSlot.findMany({ where: { businessId }, orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }] });
    });
  }

  createException(businessId: string, dto: CreateScheduleExceptionDto) {
    return this.prisma.scheduleException.upsert({
      where: { businessId_date: { businessId, date: new Date(dto.date) } },
      create: { businessId, date: new Date(dto.date), isClosed: dto.isClosed, customStartTime: dto.customStartTime, customEndTime: dto.customEndTime },
      update: { isClosed: dto.isClosed, customStartTime: dto.customStartTime, customEndTime: dto.customEndTime },
    });
  }

  removeException(businessId: string, exceptionId: string) {
    return this.prisma.scheduleException.deleteMany({ where: { id: exceptionId, businessId } });
  }
}
