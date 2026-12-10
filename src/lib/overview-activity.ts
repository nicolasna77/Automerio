import { computeServiceActivity, type ServiceActivity } from "@/lib/service-activity";

// Activité de toute l'organisation, pour la vue d'ensemble (heure de Paris) :
// - appels reçus (décrochés ou non) et réponses de l'assistant, sur
//   1 jour / 7 jours / 30 jours, comme la carte « Activité » d'une solution ;
// - sur 30 jours : ce que l'assistant a fait des appels décrochés et l'heure
//   de la journée où arrivent les appels.
// Fonction pure (testée) ; la lecture en base est dans
// overview-activity-server.ts.

// Ordre fixe, du plus utile au client au moins utile : le graphique classe
// ensuite par nombre, cet ordre départage les égalités.
export const CALL_OUTCOMES = ["appointment_booked", "order_taken", "message_taken", "transferred", "no_action"] as const;
export type OverviewCallOutcome = (typeof CALL_OUTCOMES)[number];

export type OverviewEvent =
  | { kind: "call"; occurredAt: Date; outcome: string | null }
  | { kind: "missed"; occurredAt: Date }
  | { kind: "reply"; occurredAt: Date };

export type OverviewActivity = {
  calls: ServiceActivity;
  replies: ServiceActivity;
  // 30 jours, classés du plus fréquent au moins fréquent ; les résultats à
  // zéro restent (le client voit aussi ce que l'assistant n'a pas fait).
  outcomes: { outcome: OverviewCallOutcome; count: number }[];
  // 30 jours, 24 cases de 0 h à 23 h, appels décrochés ou non.
  hours: number[];
  answeredCount: number;
};

const hourFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris",
  hour: "2-digit",
  hourCycle: "h23",
});

function isOutcome(value: string | null): value is OverviewCallOutcome {
  return value !== null && (CALL_OUTCOMES as readonly string[]).includes(value);
}

export function computeOverviewActivity(events: OverviewEvent[], now: Date = new Date()): OverviewActivity {
  const callEvents = events.filter((event) => event.kind !== "reply");
  const calls = computeServiceActivity(
    callEvents.map((event) => event.occurredAt),
    now
  );
  const replies = computeServiceActivity(
    events.filter((event) => event.kind === "reply").map((event) => event.occurredAt),
    now
  );
  const windowStart = calls.month[0]?.start ?? now.getTime();

  const outcomeCounts = new Map<OverviewCallOutcome, number>(CALL_OUTCOMES.map((outcome) => [outcome, 0]));
  const hours = Array.from({ length: 24 }, () => 0);
  let answeredCount = 0;
  for (const event of callEvents) {
    const at = event.occurredAt.getTime();
    if (at < windowStart || at > now.getTime()) continue;
    hours[Number(hourFormat.format(event.occurredAt))] += 1;
    if (event.kind === "call") {
      answeredCount += 1;
      // Un appel sans résultat noté (résumé pas encore écrit) compte « sans suite ».
      const outcome = isOutcome(event.outcome) ? event.outcome : "no_action";
      outcomeCounts.set(outcome, (outcomeCounts.get(outcome) ?? 0) + 1);
    }
  }

  const outcomes = CALL_OUTCOMES.map((outcome) => ({ outcome, count: outcomeCounts.get(outcome) ?? 0 })).sort(
    (a, b) => b.count - a.count || CALL_OUTCOMES.indexOf(a.outcome) - CALL_OUTCOMES.indexOf(b.outcome)
  );

  return { calls, replies, outcomes, hours, answeredCount };
}
