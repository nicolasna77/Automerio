// Activité d'une solution sur trois périodes, en heure de Paris :
// - « 1 jour » : les 24 dernières heures, heure par heure ;
// - « 7 jours » et « 30 jours » : jour par jour, aujourd'hui compris.
// Fonction pure (testée) ; la lecture en base est dans
// service-activity-server.ts.

export const ACTIVITY_RANGES = ["day", "week", "month"] as const;
export type ActivityRange = (typeof ACTIVITY_RANGES)[number];

// `start` : début du créneau (heure pleine, ou minuit à Paris pour un jour),
// en millisecondes, pour que le composant client formate l'étiquette.
export type ActivityBucket = { start: number; count: number };
export type ServiceActivity = Record<ActivityRange, ActivityBucket[]>;

const HOUR = 3_600_000;
const TIME_ZONE = "Europe/Paris";

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// « 2026-12-10 » : la date du jour à Paris.
function parisDayKey(date: Date): string {
  return dayKeyFormat.format(date);
}

// Minuit à Paris pour une date « AAAA-MM-JJ » : on part de minuit UTC et on
// corrige du décalage de Paris à cette heure-là (1 ou 2 h).
function parisMidnight(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d);
  const parisHour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(
      new Date(utcMidnight)
    )
  );
  return utcMidnight - parisHour * HOUR;
}

// Les `count` derniers jours à Paris, du plus ancien à aujourd'hui.
function lastDayKeys(now: Date, count: number): string[] {
  const [y, m, d] = parisDayKey(now).split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(Date.UTC(y, m - 1, d - (count - 1 - index)));
    return day.toISOString().slice(0, 10);
  });
}

function byDay(dates: Date[], now: Date, count: number): ActivityBucket[] {
  const keys = lastDayKeys(now, count);
  const counts = new Map(keys.map((key) => [key, 0]));
  for (const date of dates) {
    const key = parisDayKey(date);
    const current = counts.get(key);
    if (current !== undefined) counts.set(key, current + 1);
  }
  return keys.map((key) => ({ start: parisMidnight(key), count: counts.get(key) ?? 0 }));
}

// Les 24 dernières heures pleines, l'heure en cours comprise. Paris est
// décalé d'heures entières : l'heure pleine UTC est aussi celle de Paris.
function byHour(dates: Date[], now: Date): ActivityBucket[] {
  const currentHour = Math.floor(now.getTime() / HOUR) * HOUR;
  const first = currentHour - 23 * HOUR;
  const buckets = Array.from({ length: 24 }, (_, index) => ({ start: first + index * HOUR, count: 0 }));
  for (const date of dates) {
    const index = Math.floor((date.getTime() - first) / HOUR);
    if (index >= 0 && index < 24) buckets[index].count += 1;
  }
  return buckets;
}

export function computeServiceActivity(dates: Date[], now: Date = new Date()): ServiceActivity {
  return {
    day: byHour(dates, now),
    week: byDay(dates, now, 7),
    month: byDay(dates, now, 30),
  };
}

// Fenêtre à lire en base : 30 jours, plus une marge pour le jour entamé.
export const ACTIVITY_WINDOW_MS = 31 * 24 * HOUR;
