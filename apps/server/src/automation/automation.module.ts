import { Module } from "@nestjs/common";
import { DomainEventsService } from "./domain-events.service";

/**
 * [Enterprise, не реализовано] Точка входа для будущей кастомной
 * автоматизации: интеграции с CRM, автоотчёты и т.п. Сейчас модуль
 * содержит только запись событий в outbox (DomainEventsService).
 * Реальные обработчики (webhook dispatcher, CRM-адаптеры) добавляются
 * сюда как отдельные провайдеры, подписанные на domain_events,
 * не затрагивая BookingModule/ScheduleModule.
 */
@Module({
  providers: [DomainEventsService],
  exports: [DomainEventsService],
})
export class AutomationModule {}
