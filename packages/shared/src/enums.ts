export enum Tariff {
  BASIC = "basic",
  PRO = "pro",
  ENTERPRISE = "enterprise",
}

export enum SubscriptionStatus {
  TRIALING = "trialing",
  ACTIVE = "active",
  PAST_DUE = "past_due",
  CANCELED = "canceled",
}

export enum BusinessMemberRole {
  OWNER = "owner",
  STAFF = "staff",
}

export enum BookingStatus {
  CONFIRMED = "confirmed",
  CANCELED = "canceled",
  COMPLETED = "completed",
  NO_SHOW = "no_show",
}

export enum DomainEventType {
  BOOKING_CREATED = "booking.created",
  BOOKING_CANCELED = "booking.canceled",
  BOOKING_RESCHEDULED = "booking.rescheduled",
  SUBSCRIPTION_ACTIVATED = "subscription.activated",
}
