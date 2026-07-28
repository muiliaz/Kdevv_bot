import { BookingStatus, SubscriptionStatus, Tariff } from "./enums";

export interface BusinessDto {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  tariff: Tariff;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: string;
  bufferMinutes: number;
}

export interface ServiceDto {
  id: string;
  businessId: string;
  name: string;
  durationMinutes: number;
  price: number;
  isActive: boolean;
  sortOrder: number;
}

export interface ScheduleSlotDto {
  id: string;
  businessId: string;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
}

export interface ScheduleExceptionDto {
  id: string;
  businessId: string;
  date: string; // "YYYY-MM-DD"
  isClosed: boolean;
  customStartTime: string | null;
  customEndTime: string | null;
}

export interface AvailableSlotDto {
  startAt: string; // ISO
  endAt: string; // ISO
}

export interface DayAvailabilityDto {
  date: string; // "YYYY-MM-DD"
  hasSlots: boolean;
}

export interface BookingDto {
  id: string;
  businessId: string;
  serviceId: string;
  clientId: string;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  createdAt: string;
  canceledAt: string | null;
  service: ServiceDto;
  client: {
    id: string;
    name: string;
    phone: string;
  };
}

export interface CreateBookingRequest {
  serviceId: string;
  startAt: string; // ISO
  clientName: string;
  clientPhone: string;
}

export interface CreateBusinessRequest {
  name: string;
  slug: string;
  timezone: string;
}
