import { beforeEach, describe, expect, it, vi } from "vitest";

const { remove, update, sms, webhook } = vi.hoisted(() => ({
  remove: vi.fn(async () => ({})),
  update: vi.fn(async () => ({})),
  sms: vi.fn(async () => true),
  webhook: vi.fn(async () => {}),
}));
vi.mock("@/lib/db", () => ({ db: { booking: { delete: remove, update } } }));
vi.mock("@/lib/booking-sms", () => ({ sendAppointmentChangeSms: sms }));
vi.mock("@/lib/outgoing-webhook", () => ({ deliverWebhook: webhook }));

import { appointmentMinutes, cancelAppointment, rescheduleAppointment, type ChangeableAppointment } from "./appointment-changes";
import type { Scheduler } from "@/lib/scheduling";

const startAt = new Date("2026-12-10T09:00:00.000Z");
const newStart = new Date("2026-12-11T14:00:00.000Z");

function appointment(overrides: Partial<ChangeableAppointment> = {}): ChangeableAppointment {
  return {
    id: "bk1",
    customerName: "Julie Martin",
    customerPhone: "+33612345678",
    startAt,
    endAt: new Date("2026-12-10T09:45:00.000Z"),
    notes: null,
    googleEventId: "evt1",
    externalBookingId: null,
    ...overrides,
  };
}

function scheduler(overrides: Partial<Scheduler> = {}): Scheduler {
  return {
    provider: "google",
    fixedDurationMinutes: null,
    isSlotFree: vi.fn(async () => true),
    book: vi.fn(async () => ({ googleEventId: "evt2" })),
    cancel: vi.fn(async () => true),
    ...overrides,
  } as Scheduler;
}

beforeEach(() => vi.clearAllMocks());

describe("appointmentMinutes", () => {
  it("lit la durée du rendez-vous", () => {
    expect(appointmentMinutes(appointment())).toBe(45);
    expect(appointmentMinutes(appointment({ endAt: null }))).toBeNull();
  });
});

describe("cancelAppointment", () => {
  it("retire de l'agenda, puis de la base, et prévient (webhook, SMS)", async () => {
    const result = await cancelAppointment({ clientServiceId: "s1", appointment: appointment(), scheduler: scheduler(), channel: "dashboard" });
    expect(result).toEqual({ ok: true });
    expect(remove).toHaveBeenCalledWith({ where: { id: "bk1" } });
    expect(webhook).toHaveBeenCalledWith("s1", "booking.canceled", expect.objectContaining({ bookingId: "bk1", channel: "dashboard" }));
    expect(sms).toHaveBeenCalledWith(expect.objectContaining({ change: "canceled", startAt }));
  });

  it("garde le rendez-vous si l'agenda refuse, ou s'il n'est plus relié", async () => {
    for (const refusing of [scheduler({ cancel: vi.fn(async () => false) }), null]) {
      const result = await cancelAppointment({ clientServiceId: "s1", appointment: appointment(), scheduler: refusing, channel: "phone" });
      expect(result).toEqual({ ok: false, reason: "calendar_refused" });
    }
    expect(remove).not.toHaveBeenCalled();
    expect(sms).not.toHaveBeenCalled();
  });

  it("supprime directement un rendez-vous absent de tout agenda", async () => {
    const result = await cancelAppointment({
      clientServiceId: "s1",
      appointment: appointment({ googleEventId: null }),
      scheduler: null,
      channel: "dashboard",
    });
    expect(result).toEqual({ ok: true });
    expect(remove).toHaveBeenCalled();
  });
});

describe("rescheduleAppointment", () => {
  const slot = { startAt: newStart, durationMinutes: 45 };

  it("réserve le nouveau créneau, libère l'ancien, remet le rappel à zéro", async () => {
    const agenda = scheduler();
    const result = await rescheduleAppointment({ clientServiceId: "s1", appointment: appointment(), scheduler: agenda, slot, channel: "dashboard" });
    expect(result).toEqual({ ok: true, startAt: newStart, released: true });
    expect(agenda.cancel).toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({
      where: { id: "bk1" },
      data: {
        startAt: newStart,
        endAt: new Date("2026-12-11T14:45:00.000Z"),
        googleEventId: "evt2",
        externalBookingId: null,
        reminderSentAt: null,
      },
    });
    expect(webhook).toHaveBeenCalledWith("s1", "booking.rescheduled", expect.objectContaining({ previousStartAt: startAt.toISOString() }));
    expect(sms).toHaveBeenCalledWith(expect.objectContaining({ change: "moved", startAt: newStart }));
  });

  it("ne change rien si le créneau est pris ou refusé par l'agenda", async () => {
    const taken = await rescheduleAppointment({
      clientServiceId: "s1",
      appointment: appointment(),
      scheduler: scheduler({ isSlotFree: vi.fn(async () => false) }),
      slot,
      channel: "dashboard",
    });
    const refused = await rescheduleAppointment({
      clientServiceId: "s1",
      appointment: appointment(),
      scheduler: scheduler({ book: vi.fn(async () => null) }),
      slot,
      channel: "dashboard",
    });
    expect(taken).toEqual({ ok: false, reason: "slot_taken" });
    expect(refused).toEqual({ ok: false, reason: "calendar_refused" });
    expect(update).not.toHaveBeenCalled();
    expect(sms).not.toHaveBeenCalled();
  });

  it("sans agenda relié, ne déplace que dans le calendrier d'Automerio", async () => {
    const result = await rescheduleAppointment({ clientServiceId: "s1", appointment: appointment({ googleEventId: null }), scheduler: null, slot, channel: "dashboard" });
    expect(result).toEqual({ ok: true, startAt: newStart, released: true });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.not.objectContaining({ googleEventId: expect.anything() }) })
    );
  });
});
