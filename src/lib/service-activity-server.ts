import { db } from "@/lib/db";
import { MISSED_CALL_TYPE } from "@/lib/missed-calls";
import { ACTIVITY_WINDOW_MS, computeServiceActivity, type ServiceActivity } from "@/lib/service-activity";

// Ce que compte l'activité : les appels reçus (décrochés ou non) pour le
// téléphone, les réponses de l'assistant pour une messagerie.
const ACTIVITY_TYPES = {
  calls: ["call", MISSED_CALL_TYPE],
  messages: ["whatsapp_message", "messenger_message", "instagram_message"],
} as const;

// À n'appeler qu'après avoir vérifié que la solution appartient à
// l'organisation du client (getMyService).
export async function loadServiceActivity(
  clientServiceId: string,
  channel: keyof typeof ACTIVITY_TYPES,
  now: Date = new Date()
): Promise<ServiceActivity> {
  const rows = await db.usageEvent.findMany({
    where: {
      clientServiceId,
      type: { in: [...ACTIVITY_TYPES[channel]] },
      status: "completed",
      occurredAt: { gte: new Date(now.getTime() - ACTIVITY_WINDOW_MS) },
    },
    select: { occurredAt: true },
  });
  return computeServiceActivity(
    rows.map((row) => row.occurredAt),
    now
  );
}
