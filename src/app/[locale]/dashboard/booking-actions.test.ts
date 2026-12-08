import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, canRead, cancel, reschedule } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  canRead: vi.fn(async () => true),
  cancel: vi.fn(async () => ({ ok: true })),
  reschedule: vi.fn(async () => ({ ok: true, startAt: new Date(), released: true })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { booking: { findUnique } } }));
vi.mock("@/lib/session", () => ({ requireUser: vi.fn(async () => ({ user: { id: "u1" } })) }));
vi.mock("@/lib/client-service-access", () => ({ assertCanReadClientService: canRead }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: vi.fn(async () => true) }));
vi.mock("@/lib/scheduling", () => ({ getScheduler: vi.fn(async () => null) }));
vi.mock("@/lib/appointment-changes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/appointment-changes")>()),
  cancelAppointment: cancel,
  rescheduleAppointment: reschedule,
}));
vi.mock("next-intl/server", () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));

import { cancelBookingAction, rescheduleBookingAction } from "./booking-actions";

const inTwoDays = new Date(Date.now() + 2 * 86_400_000);

function booking(overrides: Record<string, unknown> = {}) {
  return {
    id: "bk1",
    kind: "appointment",
    clientServiceId: "s1",
    customerName: "Julie Martin",
    customerPhone: "+33612345678",
    startAt: inTwoDays,
    endAt: new Date(inTwoDays.getTime() + 45 * 60_000),
    notes: null,
    googleEventId: null,
    externalBookingId: null,
    ...overrides,
  };
}

// Jour à Paris, dans `days` jours.
function parisDayIn(days: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + days * 86_400_000));
}

beforeEach(() => {
  vi.clearAllMocks();
  findUnique.mockResolvedValue(booking());
  canRead.mockResolvedValue(true);
});

describe("cancelBookingAction", () => {
  it("annule un rendez-vous à venir de l'organisation", async () => {
    expect(await cancelBookingAction("bk1")).toMatchObject({ ok: true });
    expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ clientServiceId: "s1", channel: "dashboard" }));
  });

  it("refuse le rendez-vous d'une autre organisation", async () => {
    canRead.mockResolvedValue(false);
    expect(await cancelBookingAction("bk1")).toMatchObject({ ok: false });
    expect(cancel).not.toHaveBeenCalled();
  });

  it("refuse un rendez-vous passé, une commande ou un devis", async () => {
    for (const other of [booking({ startAt: new Date(Date.now() - 60_000) }), booking({ kind: "order" }), booking({ kind: "quote" })]) {
      findUnique.mockResolvedValue(other);
      expect(await cancelBookingAction("bk1")).toMatchObject({ ok: false });
    }
    expect(cancel).not.toHaveBeenCalled();
  });

  it("dit que l'agenda a refusé", async () => {
    cancel.mockResolvedValueOnce({ ok: false, reason: "calendar_refused" } as never);
    expect(await cancelBookingAction("bk1")).toMatchObject({ ok: false });
  });
});

describe("rescheduleBookingAction", () => {
  it("refuse un créneau illisible, passé ou trop lointain, sans rien toucher", async () => {
    for (const [day, time] of [["2026-02-30", "10:00"], ["2020-01-01", "10:00"], ["2099-01-01", "10:00"]]) {
      expect(await rescheduleBookingAction("bk1", day, time)).toMatchObject({ ok: false });
    }
    expect(findUnique).not.toHaveBeenCalled();
    expect(reschedule).not.toHaveBeenCalled();
  });

  it("garde la durée du rendez-vous", async () => {
    expect(await rescheduleBookingAction("bk1", parisDayIn(5), "10:00")).toMatchObject({ ok: true, data: { released: true } });
    expect(reschedule).toHaveBeenCalledWith(
      expect.objectContaining({ slot: expect.objectContaining({ durationMinutes: 45 }), channel: "dashboard" })
    );
  });

  it("dit qu'un créneau est pris", async () => {
    reschedule.mockResolvedValueOnce({ ok: false, reason: "slot_taken" } as never);
    expect(await rescheduleBookingAction("bk1", parisDayIn(5), "11:00")).toMatchObject({ ok: false });
  });
});
