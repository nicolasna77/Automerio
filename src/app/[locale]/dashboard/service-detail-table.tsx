import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TELEPHONY_SERVICE_SLUGS, type MyServiceDTO } from "@/lib/catalog";
import { countPendingCallbacks } from "@/lib/call-callbacks";
import { CallActivity } from "./call-activity";

// Les cartes d'activité de la page de détail d'une solution de téléphonie.

export function isLiveTelephony(item: MyServiceDTO): boolean {
  return (
    TELEPHONY_SERVICE_SLUGS.has(item.service.slug) &&
    (item.status === "ACTIVE" || item.status === "CONFIGURING")
  );
}

export function hasLiveCalls(item: MyServiceDTO): boolean {
  return isLiveTelephony(item) && Boolean(item.externalPhoneNumber);
}

// Contenu de « Appels reçus », seul ou dans l'onglet de la carte d'activité.
// Le nombre d'appels de la période est dans la carte Activité, plus haut :
// pas de compteur ici. La liste s'ouvre sur « À traiter » quand des appels
// attendent un geste.
export async function ServiceCallsContent({
  item,
  organizationId,
}: {
  item: MyServiceDTO;
  organizationId: string;
}) {
  const pending = await countPendingCallbacks(organizationId, item.clientServiceId);
  return <CallActivity clientServiceId={item.clientServiceId} initialStatus={pending > 0 ? "todo" : "all"} />;
}

export function ServiceLiveCard({ item, organizationId }: { item: MyServiceDTO; organizationId: string }) {
  const t = useTranslations("Dashboard.service");
  if (!hasLiveCalls(item)) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-base">{t("calls")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ServiceCallsContent item={item} organizationId={organizationId} />
      </CardContent>
    </Card>
  );
}
