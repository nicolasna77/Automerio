import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { MISSED_CALL_TYPE } from "@/lib/missed-calls";

// Appels qui attendent un geste du client : suite à donner notée dans le
// résumé, ou appel non décroché. Toute l'organisation, ou une seule de ses
// solutions (liste des appels de sa page) ; l'organisation reste
// toujours dans le filtre.
export function pendingCallbacksWhere(organizationId: string, clientServiceId?: string): Prisma.UsageEventWhereInput {
  return {
    status: "completed",
    handledAt: null,
    // Une solution résiliée n'est plus dans « Vos solutions » : ses appels ne
    // comptent plus dans les pastilles ni dans la barre latérale.
    clientService: { organizationId, status: { not: "CANCELED" } },
    ...(clientServiceId ? { clientServiceId } : {}),
    OR: [{ type: "call", callSummary: { followUp: { not: null } } }, { type: MISSED_CALL_TYPE }],
  };
}

// Nombre d'appels à rappeler par solution : la pastille de chaque ligne du
// tableau « Vos solutions ».
export async function pendingCallbacksByService(organizationId: string): Promise<Record<string, number>> {
  const groups = await db.usageEvent.groupBy({
    by: ["clientServiceId"],
    where: pendingCallbacksWhere(organizationId),
    _count: { _all: true },
  });
  return Object.fromEntries(groups.map((group) => [group.clientServiceId, group._count._all]));
}

export function countPendingCallbacks(organizationId: string, clientServiceId?: string): Promise<number> {
  return db.usageEvent.count({ where: pendingCallbacksWhere(organizationId, clientServiceId) });
}
