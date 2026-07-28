import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { UpsertServiceDto } from "./dto/upsert-service.dto";

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  listActive(businessId: string) {
    return this.prisma.service.findMany({
      where: { businessId, isActive: true },
      orderBy: { sortOrder: "asc" },
    });
  }

  listAll(businessId: string) {
    return this.prisma.service.findMany({
      where: { businessId },
      orderBy: { sortOrder: "asc" },
    });
  }

  create(businessId: string, dto: UpsertServiceDto) {
    return this.prisma.service.create({
      data: { businessId, ...dto },
    });
  }

  async update(businessId: string, serviceId: string, dto: Partial<UpsertServiceDto>) {
    await this.assertBelongsToBusiness(businessId, serviceId);
    return this.prisma.service.update({ where: { id: serviceId }, data: dto });
  }

  async remove(businessId: string, serviceId: string) {
    await this.assertBelongsToBusiness(businessId, serviceId);
    // Soft-delete: past bookings still reference this service.
    return this.prisma.service.update({ where: { id: serviceId }, data: { isActive: false } });
  }

  private async assertBelongsToBusiness(businessId: string, serviceId: string) {
    const service = await this.prisma.service.findUnique({ where: { id: serviceId } });
    if (!service || service.businessId !== businessId) {
      throw new NotFoundException("Услуга не найдена");
    }
  }
}
