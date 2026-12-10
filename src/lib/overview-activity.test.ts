import { describe, expect, it } from "vitest";
import { computeOverviewActivity } from "@/lib/overview-activity";

// 10 décembre 2026, 15 h à Paris (UTC+1).
const NOW = new Date("2026-12-10T14:00:00Z");

describe("computeOverviewActivity", () => {
  it("compte les appels (décrochés ou non) et les réponses, comme l'activité d'une solution", () => {
    const activity = computeOverviewActivity(
      [
        { kind: "call", occurredAt: new Date("2026-12-10T08:30:00Z"), outcome: "appointment_booked" },
        { kind: "missed", occurredAt: new Date("2026-12-10T09:00:00Z") },
        { kind: "reply", occurredAt: new Date("2026-12-09T10:00:00Z") },
        // Hors période : 40 jours plus tôt.
        { kind: "call", occurredAt: new Date("2026-10-31T10:00:00Z"), outcome: "order_taken" },
      ],
      NOW
    );
    expect(activity.calls.month).toHaveLength(30);
    expect(activity.calls.month.at(-1)?.count).toBe(2);
    expect(activity.replies.week.at(-2)?.count).toBe(1);
    expect(activity.answeredCount).toBe(1);
  });

  it("classe les résultats des appels décrochés, sans suite par défaut", () => {
    const at = new Date("2026-12-08T10:00:00Z");
    const activity = computeOverviewActivity(
      [
        { kind: "call", occurredAt: at, outcome: "message_taken" },
        { kind: "call", occurredAt: at, outcome: "message_taken" },
        { kind: "call", occurredAt: at, outcome: "appointment_booked" },
        { kind: "call", occurredAt: at, outcome: null },
        { kind: "missed", occurredAt: at },
      ],
      NOW
    );
    expect(activity.outcomes).toEqual([
      { outcome: "message_taken", count: 2 },
      { outcome: "appointment_booked", count: 1 },
      { outcome: "no_action", count: 1 },
      { outcome: "order_taken", count: 0 },
      { outcome: "transferred", count: 0 },
    ]);
  });

  it("répartit les appels par heure de Paris, réponses exclues", () => {
    const activity = computeOverviewActivity(
      [
        // 8 h 30 UTC en décembre = 9 h 30 à Paris.
        { kind: "call", occurredAt: new Date("2026-12-10T08:30:00Z"), outcome: "transferred" },
        { kind: "missed", occurredAt: new Date("2026-12-09T08:05:00Z") },
        { kind: "reply", occurredAt: new Date("2026-12-09T08:05:00Z") },
      ],
      NOW
    );
    expect(activity.hours).toHaveLength(24);
    expect(activity.hours[9]).toBe(2);
    expect(activity.hours.reduce((a, b) => a + b, 0)).toBe(2);
  });
});
