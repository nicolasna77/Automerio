import type { Booking } from "@prisma/client";
import type {
  CalendarBooking,
  UnscheduledBooking,
} from "@/components/bookings-calendar";

const KIND_LABELS: Record<string, string> = {
  appointment: "Rendez-vous",
  order: "Commande",
  quote: "Devis",
};

const WINDOW_MONTHS = 12;

export function calendarWindow(): { gte: Date; lte: Date } {
  const now = new Date();
  return {
    gte: new Date(now.getFullYear(), now.getMonth() - WINDOW_MONTHS, 1),
    lte: new Date(now.getFullYear(), now.getMonth() + WINDOW_MONTHS + 1, 0),
  };
}

export function toCalendarBookings<
  T extends Pick<
    Booking,
    "id" | "kind" | "customerName" | "startAt" | "endAt" | "notes" | "googleEventId"
  >,
>(
  bookings: T[],
  options: {
    subtitle: (booking: T) => string;
    isSynced: (booking: T) => boolean;
    // Tableau de bord client : un rendez-vous à venir peut être annulé ou
    // déplacé depuis sa fiche. Jamais dans l'espace admin.
    manageable?: boolean;
  },
  now: Date = new Date()
): { scheduled: CalendarBooking[]; unscheduled: UnscheduledBooking[] } {
  const scheduled: CalendarBooking[] = [];
  const unscheduled: UnscheduledBooking[] = [];

  for (const booking of bookings) {
    if (booking.startAt) {
      scheduled.push({
        id: booking.id,
        date: booking.startAt,
        endDate: booking.endAt,
        title: booking.customerName,
        subtitle: options.subtitle(booking),
        notes: booking.notes,
        synced: options.isSynced(booking),
        manageable:
          options.manageable === true && booking.kind === "appointment" && booking.startAt.getTime() > now.getTime(),
      });
    } else {
      unscheduled.push({
        id: booking.id,
        title: `${KIND_LABELS[booking.kind] ?? booking.kind} · ${booking.customerName}`,
        subtitle: options.subtitle(booking),
        notes: booking.notes,
      });
    }
  }

  return { scheduled, unscheduled };
}
