import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AvailableSlotDto,
  BookingDto,
  BusinessDto,
  CreateBookingRequest,
  CreateBusinessRequest,
  ScheduleExceptionDto,
  ScheduleSlotDto,
  ServiceDto,
} from "@kbot/shared";
import { api } from "./client";

// ---- Business ----

export function useBusinessBySlug(slug: string | undefined) {
  return useQuery({
    queryKey: ["business", "by-slug", slug],
    queryFn: () => api.get<BusinessDto>(`/business/by-slug/${slug}`),
    enabled: Boolean(slug),
  });
}

export function useMyBusinesses() {
  return useQuery({
    queryKey: ["business", "mine"],
    queryFn: () => api.get<BusinessDto[]>("/business/mine"),
  });
}

/** Businesses this Telegram user has booked with before — for the "I'm a client" entry without a slug link. */
export function useMyClientBusinesses() {
  return useQuery({
    queryKey: ["business", "client-mine"],
    queryFn: () => api.get<BusinessDto[]>("/business/client-mine"),
  });
}

export function useCreateBusiness() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateBusinessRequest) => api.post<BusinessDto>("/business", dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["business", "mine"] }),
  });
}

// ---- Subscription ----

export function useCreateSubscriptionInvoice(businessId: string | undefined) {
  return useMutation({
    mutationFn: (tariff: "pro") => api.post<{ url: string }>(`/subscription/${businessId}/invoice`, { tariff }),
  });
}

// ---- Calendar integration (Google, Pro) ----

export function useGoogleCalendarStatus(businessId: string | undefined) {
  return useQuery({
    queryKey: ["calendar-integration", businessId, "google", "status"],
    queryFn: () => api.get<{ connected: boolean }>(`/calendar-integration/${businessId}/google/status`),
    enabled: Boolean(businessId),
  });
}

export function useGoogleCalendarConnectUrl(businessId: string | undefined) {
  return useMutation({
    mutationFn: () => api.get<{ url: string }>(`/calendar-integration/${businessId}/google/connect-url`),
  });
}

export function useDisconnectGoogleCalendar(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ ok: true }>(`/calendar-integration/${businessId}/google/disconnect`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["calendar-integration", businessId, "google", "status"] }),
  });
}

// ---- Catalog (services) ----

export function useActiveServices(businessId: string | undefined) {
  return useQuery({
    queryKey: ["catalog", businessId, "active"],
    queryFn: () => api.get<ServiceDto[]>(`/catalog/${businessId}`),
    enabled: Boolean(businessId),
  });
}

export function useAllServices(businessId: string | undefined) {
  return useQuery({
    queryKey: ["catalog", businessId, "all"],
    queryFn: () => api.get<ServiceDto[]>(`/catalog/${businessId}/admin`),
    enabled: Boolean(businessId),
  });
}

export interface UpsertServiceInput {
  name: string;
  durationMinutes: number;
  price: number;
  isActive?: boolean;
  sortOrder?: number;
}

export function useCreateService(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpsertServiceInput) => api.post<ServiceDto>(`/catalog/${businessId}`, dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["catalog", businessId] }),
  });
}

export function useUpdateService(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ serviceId, dto }: { serviceId: string; dto: Partial<UpsertServiceInput> }) =>
      api.patch<ServiceDto>(`/catalog/${businessId}/${serviceId}`, dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["catalog", businessId] }),
  });
}

export function useDeleteService(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (serviceId: string) => api.delete(`/catalog/${businessId}/${serviceId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["catalog", businessId] }),
  });
}

// ---- Schedule ----

export interface ScheduleData {
  slots: ScheduleSlotDto[];
  exceptions: ScheduleExceptionDto[];
}

export function useSchedule(businessId: string | undefined) {
  return useQuery({
    queryKey: ["schedule", businessId],
    queryFn: () => api.get<ScheduleData>(`/schedule/${businessId}`),
    enabled: Boolean(businessId),
  });
}

export function useReplaceScheduleSlots(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slots: Array<{ dayOfWeek: number; startTime: string; endTime: string }>) =>
      api.put<ScheduleSlotDto[]>(`/schedule/${businessId}/slots`, { slots }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedule", businessId] }),
  });
}

export function useCreateScheduleException(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: { date: string; isClosed: boolean; customStartTime?: string; customEndTime?: string }) =>
      api.post<ScheduleExceptionDto>(`/schedule/${businessId}/exceptions`, dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedule", businessId] }),
  });
}

export function useDeleteScheduleException(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (exceptionId: string) => api.delete(`/schedule/${businessId}/exceptions/${exceptionId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedule", businessId] }),
  });
}

// ---- Booking / availability ----

export function useAvailableDays(
  businessId: string | undefined,
  serviceId: string | undefined,
  month: string,
  excludeBookingId?: string,
) {
  return useQuery({
    queryKey: ["availability-days", businessId, serviceId, month, excludeBookingId],
    queryFn: () =>
      api.get<string[]>(
        `/booking/${businessId}/availability-days?serviceId=${serviceId}&month=${month}${excludeBookingId ? `&excludeBookingId=${excludeBookingId}` : ""}`,
      ),
    enabled: Boolean(businessId && serviceId),
    // Keep last month's days on screen while the new month loads — otherwise the
    // calendar flashes to "everything disabled" for a beat on every swipe.
    placeholderData: keepPreviousData,
  });
}

export function useAvailableSlots(
  businessId: string | undefined,
  serviceId: string | undefined,
  date: string | undefined,
  excludeBookingId?: string,
) {
  return useQuery({
    queryKey: ["availability", businessId, serviceId, date, excludeBookingId],
    queryFn: () =>
      api.get<AvailableSlotDto[]>(
        `/booking/${businessId}/availability?serviceId=${serviceId}&date=${date}${excludeBookingId ? `&excludeBookingId=${excludeBookingId}` : ""}`,
      ),
    enabled: Boolean(businessId && serviceId && date),
    placeholderData: keepPreviousData,
  });
}

export function useCreateBooking(businessId: string | undefined) {
  return useMutation({
    mutationFn: (dto: CreateBookingRequest) => api.post<BookingDto>(`/booking/${businessId}`, dto),
  });
}

/** Owner adds a booking on behalf of a client without a Telegram account (phone call, walk-in). */
export function useCreateManualBooking(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateBookingRequest) => api.post<BookingDto>(`/booking/${businessId}/manual`, dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bookings", businessId] }),
  });
}

export function useBookingsInRange(businessId: string | undefined, from: string, to: string) {
  return useQuery({
    queryKey: ["bookings", businessId, from, to],
    queryFn: () => api.get<BookingDto[]>(`/booking/${businessId}?from=${from}&to=${to}`),
    enabled: Boolean(businessId),
    // Same reasoning as availability: don't blank the calendar out while a new month's bookings load.
    placeholderData: keepPreviousData,
  });
}

export function useCancelBooking(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => api.post<BookingDto>(`/booking/${businessId}/${bookingId}/cancel`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bookings", businessId] }),
  });
}

export function useRescheduleBooking(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, startAt }: { bookingId: string; startAt: string }) =>
      api.patch<BookingDto>(`/booking/${businessId}/${bookingId}`, { startAt }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bookings", businessId] }),
  });
}

// ---- Client's own bookings ----

export function useMyBookings(businessId: string | undefined) {
  return useQuery({
    queryKey: ["my-bookings", businessId],
    queryFn: () => api.get<BookingDto[]>(`/booking/${businessId}/mine`),
    enabled: Boolean(businessId),
  });
}

export function useCancelMyBooking(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => api.post<BookingDto>(`/booking/${businessId}/${bookingId}/cancel-self`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-bookings", businessId] }),
  });
}

// ---- Pro settings ----

export function useSetBufferMinutes(businessId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bufferMinutes: number) => api.patch<BusinessDto>(`/business/${businessId}/buffer`, { bufferMinutes }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["business", "mine"] }),
  });
}
