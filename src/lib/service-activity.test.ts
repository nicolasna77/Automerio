import { describe, expect, it } from "vitest";
import { computeServiceActivity } from "./service-activity";

const total = (buckets: { count: number }[]) => buckets.reduce((sum, b) => sum + b.count, 0);

describe("computeServiceActivity", () => {
  // 10 décembre 2026, 15 h 30 à Paris (UTC+1).
  const now = new Date("2026-12-10T14:30:00Z");

  it("découpe les trois périodes en 24 heures, 7 jours et 30 jours", () => {
    const activity = computeServiceActivity([], now);
    expect(activity.day).toHaveLength(24);
    expect(activity.week).toHaveLength(7);
    expect(activity.month).toHaveLength(30);
  });

  it("range chaque événement dans la bonne période", () => {
    const dates = [
      new Date("2026-12-10T14:10:00Z"), // il y a 20 min
      new Date("2026-12-09T16:00:00Z"), // il y a 22 h 30
      new Date("2026-12-08T10:00:00Z"), // avant-hier
      new Date("2026-11-20T10:00:00Z"), // il y a 20 jours
      new Date("2026-10-01T10:00:00Z"), // hors fenêtre
    ];
    const activity = computeServiceActivity(dates, now);
    expect(total(activity.day)).toBe(2);
    expect(total(activity.week)).toBe(3);
    expect(total(activity.month)).toBe(4);
    expect(activity.day.at(-1)?.count).toBe(1);
  });

  it("compte les jours en heure de Paris, pas en UTC", () => {
    // 9 décembre 23 h 30 UTC = 10 décembre 0 h 30 à Paris : aujourd'hui.
    const activity = computeServiceActivity([new Date("2026-12-09T23:30:00Z")], now);
    expect(activity.week.at(-1)?.count).toBe(1);
    expect(activity.week.at(-1)?.start).toBe(Date.parse("2026-12-09T23:00:00Z"));
  });

  it("garde minuit à Paris en heure d'été", () => {
    const summer = computeServiceActivity([], new Date("2026-07-15T10:00:00Z"));
    expect(summer.week.at(-1)?.start).toBe(Date.parse("2026-07-14T22:00:00Z"));
  });
});
