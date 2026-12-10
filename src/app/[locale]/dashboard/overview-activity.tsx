import { db } from "@/lib/db";
import { MESSAGING_SERVICE_SLUGS, TELEPHONY_SERVICE_SLUGS } from "@/lib/catalog";
import { loadOverviewActivity } from "@/lib/overview-activity-server";
import { OverviewActivityCharts } from "./overview-activity-charts";

// Graphiques de la vue d'ensemble : appels reçus et réponses de l'assistant
// (1 jour / 7 jours / 30 jours), puis, sur 30 jours, ce que l'assistant a
// fait des appels et les heures d'appel. Un
// graphique n'apparaît que si le client a la solution qui le nourrit, ou s'il
// reste de l'activité d'une solution résiliée.
export async function OverviewActivity({ organizationId }: { organizationId: string }) {
  const [activity, services] = await Promise.all([
    loadOverviewActivity(organizationId),
    db.clientService.findMany({
      where: { organizationId, status: { not: "CANCELED" } },
      select: { service: { select: { slug: true } } },
    }),
  ]);
  const slugs = services.map((row) => row.service.slug);
  const total = (buckets: { count: number }[]) => buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const showCalls = slugs.some((slug) => TELEPHONY_SERVICE_SLUGS.has(slug)) || total(activity.calls.month) > 0;
  const showReplies = slugs.some((slug) => MESSAGING_SERVICE_SLUGS.has(slug)) || total(activity.replies.month) > 0;
  if (!showCalls && !showReplies) return null;

  return <OverviewActivityCharts activity={activity} showCalls={showCalls} showReplies={showReplies} />;
}
