import { describe, expect, it } from "vitest";
import { parisDayKey, parisDayRange, parisDateTime } from "./paris-day";

describe("jours à l'heure de Paris", () => {
  it("donne le jour parisien d'un instant, même tard le soir en UTC", () => {
    // 23 h 30 UTC le 30 septembre = 1 h 30 le 1er octobre à Paris (heure d'été).
    expect(parisDayKey(new Date("2026-09-30T23:30:00Z"))).toBe("2026-10-01");
  });

  it("borne un jour d'été de minuit à minuit, heure de Paris", () => {
    expect(parisDayRange("2026-07-14")).toEqual({
      gte: new Date("2026-07-13T22:00:00Z"),
      lt: new Date("2026-07-14T22:00:00Z"),
    });
  });

  it("gère le passage à l'heure d'hiver (journée de 25 heures)", () => {
    const range = parisDayRange("2026-10-25")!;
    expect(range.gte).toEqual(new Date("2026-10-24T22:00:00Z"));
    expect(range.lt).toEqual(new Date("2026-10-25T23:00:00Z"));
  });

  it("refuse une clé invalide", () => {
    expect(parisDayRange("2026-13-01")).toBeNull();
    expect(parisDayRange("hier")).toBeNull();
    expect(parisDayRange("2026-02-30")).toBeNull();
  });
});

describe("parisDateTime", () => {
  it("convertit un jour et une heure de Paris, heure d'hiver comme d'été", () => {
    expect(parisDateTime("2026-12-08", "14:30")?.toISOString()).toBe("2026-12-08T13:30:00.000Z");
    expect(parisDateTime("2026-07-14", "09:00")?.toISOString()).toBe("2026-07-14T07:00:00.000Z");
  });

  it("refuse une heure qui n'existe pas au passage à l'heure d'été", () => {
    expect(parisDateTime("2026-03-29", "02:30")).toBeNull();
    expect(parisDateTime("2026-03-29", "03:00")?.toISOString()).toBe("2026-03-29T01:00:00.000Z");
  });

  it("refuse une date ou une heure illisible", () => {
    for (const [day, time] of [["2026-02-30", "10:00"], ["2026-12-08", "24:00"], ["08/12/2026", "10:00"], ["2026-12-08", "9h"]]) {
      expect(parisDateTime(day, time)).toBeNull();
    }
  });
});
