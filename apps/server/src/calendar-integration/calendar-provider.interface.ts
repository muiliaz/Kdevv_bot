export interface BusyInterval {
  start: Date;
  end: Date;
}

export interface BookingForExport {
  startAt: Date;
  endAt: Date;
  title: string;
}

/**
 * [Pro] Единая точка расширения для внешних календарей. AvailabilityService
 * зовёт pullBusyTimes() при расчёте слотов, BookingService — pushBooking()
 * после создания записи. Единственная реализация — GoogleCalendarProvider
 * (см. calendar-integration.module.ts): она сама смотрит в таблицу
 * calendar_integrations и для businessId без активной интеграции ведёт
 * себя как no-op, так что Basic ничего не замечает.
 */
export interface CalendarProvider {
  pullBusyTimes(businessId: string, rangeStart: Date, rangeEnd: Date): Promise<BusyInterval[]>;
  pushBooking(businessId: string, booking: BookingForExport): Promise<void>;
}

export const CALENDAR_PROVIDER = Symbol("CALENDAR_PROVIDER");
