import { db } from "@/lib/db";
import type { Scheduler } from "@/lib/scheduling";
import { sendAppointmentChangeSms } from "@/lib/booking-sms";
import { deliverWebhook } from "@/lib/outgoing-webhook";

// Annuler ou déplacer un rendez-vous : mêmes effets qu'il soit demandé au
// téléphone (outils de l'agent vocal) ou depuis le calendrier du tableau de
// bord. Agenda relié d'abord, base ensuite, puis webhook et SMS au client
// final, sans jamais bloquer sur ces deux derniers.

export type AppointmentChannel = "phone" | "dashboard";

export type ChangeableAppointment = {
  id: string;
  customerName: string;
  customerPhone: string;
  startAt: Date;
  endAt: Date | null;
  notes: string | null;
  googleEventId: string | null;
  externalBookingId: string | null;
};

function isInCalendar(appointment: ChangeableAppointment): boolean {
  return Boolean(appointment.googleEventId || appointment.externalBookingId);
}

// Durée actuelle du rendez-vous, en minutes, si elle est connue.
export function appointmentMinutes(appointment: ChangeableAppointment): number | null {
  return appointment.endAt
    ? Math.round((appointment.endAt.getTime() - appointment.startAt.getTime()) / 60_000)
    : null;
}

export type CancelResult = { ok: true } | { ok: false; reason: "calendar_refused" };

// Un rendez-vous présent dans l'agenda relié n'est supprimé de la base
// qu'une fois retiré de l'agenda ; absent de tout agenda, il est supprimé
// directement.
export async function cancelAppointment(input: {
  clientServiceId: string;
  appointment: ChangeableAppointment;
  scheduler: Scheduler | null;
  channel: AppointmentChannel;
}): Promise<CancelResult> {
  const { clientServiceId, appointment, scheduler, channel } = input;
  if (isInCalendar(appointment)) {
    const removed = scheduler ? await scheduler.cancel(appointment) : false;
    if (!removed) return { ok: false, reason: "calendar_refused" };
  }
  await db.booking.delete({ where: { id: appointment.id } });

  void deliverWebhook(clientServiceId, "booking.canceled", {
    bookingId: appointment.id,
    customerName: appointment.customerName,
    customerPhone: appointment.customerPhone,
    startAt: appointment.startAt.toISOString(),
    channel,
  });
  void sendAppointmentChangeSms({
    clientServiceId,
    change: "canceled",
    customerPhone: appointment.customerPhone,
    startAt: appointment.startAt,
  }).catch((err) => console.error("[sms] annulation impossible :", err));
  return { ok: true };
}

export type RescheduleResult =
  | { ok: true; startAt: Date; released: boolean }
  | { ok: false; reason: "slot_taken" | "calendar_refused" };

// Le nouveau créneau est réservé d'abord : si l'agenda le refuse, l'ancien
// reste valable. Sans agenda relié, seul le calendrier d'Automerio change.
export async function rescheduleAppointment(input: {
  clientServiceId: string;
  appointment: ChangeableAppointment;
  scheduler: Scheduler | null;
  slot: { startAt: Date; durationMinutes: number };
  channel: AppointmentChannel;
}): Promise<RescheduleResult> {
  const { clientServiceId, appointment, scheduler, slot, channel } = input;

  let booked: { googleEventId?: string; externalBookingId?: string } | null = null;
  let released = true;
  if (scheduler) {
    if (!(await scheduler.isSlotFree(slot.startAt, slot.durationMinutes))) {
      return { ok: false, reason: "slot_taken" };
    }
    booked = await scheduler.book({
      startAt: slot.startAt,
      durationMinutes: slot.durationMinutes,
      customerName: appointment.customerName,
      customerPhone: appointment.customerPhone,
      customerEmail: null,
      notes: appointment.notes,
    });
    if (!booked) return { ok: false, reason: "calendar_refused" };
    if (isInCalendar(appointment)) {
      released = await scheduler.cancel(appointment);
      if (!released) console.error(`[agenda] ancien créneau non libéré pour le rendez-vous ${appointment.id}`);
    }
  }

  const endAt = new Date(slot.startAt.getTime() + slot.durationMinutes * 60_000);
  await db.booking.update({
    where: { id: appointment.id },
    data: {
      startAt: slot.startAt,
      endAt,
      ...(scheduler && {
        googleEventId: booked?.googleEventId ?? null,
        externalBookingId: booked?.externalBookingId ?? null,
      }),
      // Nouveau rendez-vous, nouveau rappel la veille.
      reminderSentAt: null,
    },
  });

  void deliverWebhook(clientServiceId, "booking.rescheduled", {
    bookingId: appointment.id,
    customerName: appointment.customerName,
    customerPhone: appointment.customerPhone,
    previousStartAt: appointment.startAt.toISOString(),
    startAt: slot.startAt.toISOString(),
    endAt: endAt.toISOString(),
    channel,
  });
  void sendAppointmentChangeSms({
    clientServiceId,
    change: "moved",
    customerPhone: appointment.customerPhone,
    startAt: slot.startAt,
  }).catch((err) => console.error("[sms] déplacement impossible :", err));
  return { ok: true, startAt: slot.startAt, released };
}
