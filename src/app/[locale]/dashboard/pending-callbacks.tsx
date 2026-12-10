import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatFrenchPhone } from "@/lib/phone-format";
import { BellRing, Phone } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { countPendingCallbacks, listPendingCallbacks, type PendingCallback } from "@/lib/call-callbacks";
import { MarkHandledButton } from "./mark-handled-button";

function formatDateTime(date: Date): string {
  return date.toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
}

type Translate = Awaited<ReturnType<typeof getTranslations<"Dashboard.overview.callbacks">>>;

// Une ligne par appel : ce qu'il faut faire, qui, quand, puis « Rappeler »
// et « Traité ». Le nom de la solution n'est affiché que dans la vue
// d'ensemble, qui mélange toutes les solutions.
function CallbackRows({
  callbacks,
  showService,
  t,
}: {
  callbacks: PendingCallback[];
  showService: boolean;
  t: Translate;
}) {
  return (
    <ul className="divide-y divide-border">
      {callbacks.map((callback) => {
        const who =
          callback.callerName ?? (callback.fromNumber ? formatFrenchPhone(callback.fromNumber) : t("hiddenNumber"));
        // Appel non décroché : pas de résumé, le motif dit pourquoi.
        const title = callback.missedReason ? t("missedTitle") : (callback.reason ?? who);
        const detail = callback.missedReason ? t(`missedReason.${callback.missedReason}`) : callback.followUp;
        const showWho = Boolean(callback.missedReason || callback.reason);
        return (
          <li key={callback.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-foreground">{title}</p>
              <p className="mt-0.5 text-sm text-foreground">{detail}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {showWho ? `${who} · ` : ""}
                {showService && (
                  <>
                    <Link
                      href={`/dashboard/services/${callback.clientServiceId}`}
                      className="underline-offset-4 hover:text-foreground hover:underline"
                    >
                      {callback.serviceName}
                    </Link>{" "}
                    ·{" "}
                  </>
                )}
                {formatDateTime(callback.occurredAt)}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              {callback.fromNumber && (
                <a href={`tel:${callback.fromNumber}`} className={buttonVariants({ size: "sm" })}>
                  <Phone aria-hidden="true" data-icon="inline-start" />
                  {t("callBack")}
                </a>
              )}
              <MarkHandledButton clientServiceId={callback.clientServiceId} callId={callback.id} label={title} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Vue d'ensemble : les appels à rappeler de toutes les solutions.
export async function PendingCallbacks({ organizationId }: { organizationId: string }) {
  const [callbacks, total, t] = await Promise.all([
    listPendingCallbacks(organizationId),
    countPendingCallbacks(organizationId),
    getTranslations("Dashboard.overview.callbacks"),
  ]);
  if (callbacks.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-base">
          {t("title")}
        </CardTitle>
        <CardDescription>{t("pending", { count: total })}</CardDescription>
      </CardHeader>
      <CardContent>
        <CallbackRows callbacks={callbacks} showService t={t} />
        {total > callbacks.length && <p className="mt-3 text-xs text-muted-foreground">{t("others")}</p>}
      </CardContent>
    </Card>
  );
}

// Page d'une solution : bandeau de notification en tête, couleur « à
// traiter », avec les appels à rappeler de cette solution seulement. Rien
// quand il n'y en a pas.
export async function ServiceCallbacksBanner({
  organizationId,
  clientServiceId,
}: {
  organizationId: string;
  clientServiceId: string;
}) {
  const [callbacks, total, t] = await Promise.all([
    listPendingCallbacks(organizationId, 3, clientServiceId),
    countPendingCallbacks(organizationId, clientServiceId),
    getTranslations("Dashboard.overview.callbacks"),
  ]);
  if (callbacks.length === 0) return null;

  return (
    <section
      aria-labelledby="service-callbacks-title"
      className="mt-6 rounded-lg border border-attention/40 bg-attention/5 p-4"
    >
      <div className="mb-3 flex items-start gap-2.5">
        <BellRing className="mt-0.5 size-5 shrink-0 text-attention" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="service-callbacks-title" className="font-semibold text-foreground">
            {t("title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("pending", { count: total })}</p>
        </div>
      </div>
      <CallbackRows callbacks={callbacks} showService={false} t={t} />
      {total > callbacks.length && <p className="mt-3 text-xs text-muted-foreground">{t("othersBelow")}</p>}
    </section>
  );
}
