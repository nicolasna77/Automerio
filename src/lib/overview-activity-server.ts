import { db } from "@/lib/db";
import { MISSED_CALL_TYPE } from "@/lib/missed-calls";
import { computeOverviewActivity, type OverviewActivity, type OverviewEvent } from "@/lib/overview-activity";
import { ACTIVITY_WINDOW_MS } from "@/lib/service-activity";

const REPLY_TYPES = ["whatsapp_message", "messenger_message", "instagram_message"];

// Toujours par l'organisation active, jamais par le seul utilisateur. Deux
// lectures : les appels avec leur résultat (métadonnées), les réponses avec
// leur seule date (une messagerie peut en compter des milliers par mois).
export async function loadOverviewActivity(organizationId: string, now: Date = new Date()): Promise<OverviewActivity> {
  const window = {
    clientService: { organizationId },
    status: "completed",
    occurredAt: { gte: new Date(now.getTime() - ACTIVITY_WINDOW_MS) },
  };
  const [calls, replies] = await Promise.all([
    db.usageEvent.findMany({
      where: { ...window, type: { in: ["call", MISSED_CALL_TYPE] } },
      select: { type: true, occurredAt: true, metadata: true },
    }),
    db.usageEvent.findMany({
      where: { ...window, type: { in: REPLY_TYPES } },
      select: { occurredAt: true },
    }),
  ]);
  const events: OverviewEvent[] = [
    ...calls.map((row): OverviewEvent => {
      if (row.type === MISSED_CALL_TYPE) return { kind: "missed", occurredAt: row.occurredAt };
      const outcome = (row.metadata as Record<string, unknown> | null)?.outcome;
      return { kind: "call", occurredAt: row.occurredAt, outcome: typeof outcome === "string" ? outcome : null };
    }),
    ...replies.map((row): OverviewEvent => ({ kind: "reply", occurredAt: row.occurredAt })),
  ];
  return computeOverviewActivity(events, now);
}
