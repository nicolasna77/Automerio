"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { assertCanReadClientService } from "@/lib/client-service-access";
import { checkRateLimit } from "@/lib/rate-limit";
import { actionError, runAction } from "@/lib/run-action";
import { getScheduler } from "@/lib/scheduling";
import { parisDateTime } from "@/lib/paris-day";
import { LIMITS } from "@/lib/voice-agent/tool-args";
import {
  appointmentMinutes,
  cancelAppointment,
  rescheduleAppointment,
  type ChangeableAppointment,
} from "@/lib/appointment-changes";

// Annuler ou déplacer un rendez-vous depuis le calendrier du tableau de bord :
// tout membre de l'organisation de la solution, rendez-vous à venir
// seulement. Mêmes effets qu'au téléphone (src/lib/appointment-changes.ts).
async function requireChangeableAppointment(
  bookingId: string
): Promise<{ clientServiceId: string; appointment: ChangeableAppointment }> {
  const session = await requireUser();
  if (!(await checkRateLimit("booking-change", session.user.id, "10 m", 20))) {
    throw actionError("tooManyAttempts");
  }

  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      kind: true,
      clientServiceId: true,
      customerName: true,
      customerPhone: true,
      startAt: true,
      endAt: true,
      notes: true,
      googleEventId: true,
      externalBookingId: true,
    },
  });
  if (!booking || !(await assertCanReadClientService(booking.clientServiceId, session.user.id))) {
    throw actionError("bookingNotFound");
  }
  const { kind, clientServiceId, startAt, ...rest } = booking;
  if (kind !== "appointment" || !startAt || startAt.getTime() <= Date.now()) {
    throw actionError("bookingNotChangeable");
  }
  return { clientServiceId, appointment: { ...rest, startAt } };
}

export async function cancelBookingAction(bookingId: string) {
  return runAction(async () => {
    const { clientServiceId, appointment } = await requireChangeableAppointment(bookingId);
    const result = await cancelAppointment({
      clientServiceId,
      appointment,
      scheduler: await getScheduler(clientServiceId),
      channel: "dashboard",
    });
    if (!result.ok) throw actionError("calendarCancelRefused");
    revalidatePath("/dashboard", "layout");
  });
}

// `day` (AAAA-MM-JJ) et `time` (HH:MM) : heure de Paris.
export async function rescheduleBookingAction(bookingId: string, day: string, time: string) {
  return runAction(async () => {
    const startAt = parisDateTime(day, time);
    if (!startAt) throw actionError("slotInvalid");
    const now = Date.now();
    if (startAt.getTime() <= now) throw actionError("slotInPast");
    if (startAt.getTime() > now + LIMITS.bookingHorizonMs) throw actionError("slotTooFar");

    const { clientServiceId, appointment } = await requireChangeableAppointment(bookingId);
    if (startAt.getTime() === appointment.startAt.getTime()) throw actionError("slotUnchanged");

    const scheduler = await getScheduler(clientServiceId);
    const result = await rescheduleAppointment({
      clientServiceId,
      appointment,
      scheduler,
      slot: {
        startAt,
        // Même durée qu'avant, sauf durée imposée par l'agenda.
        durationMinutes: scheduler?.fixedDurationMinutes ?? appointmentMinutes(appointment) ?? 30,
      },
      channel: "dashboard",
    });
    if (!result.ok) throw actionError(result.reason === "slot_taken" ? "slotTaken" : "calendarBookRefused");
    revalidatePath("/dashboard", "layout");
    return { released: result.released };
  });
}
