import { titleMetadata } from "@/i18n/metadata";
import { getLabels } from "@/lib/labels-server";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireActiveOrganization } from "@/lib/organization";
import { canManageOrganization } from "@/lib/client-service-access";
import { SETUP_ANCHOR, type MyServiceDTO } from "@/lib/catalog";
import { getMySubscriptions, quotasByService } from "@/lib/subscriptions";
import { toMyServiceDTO } from "../get-my-service";
import { CheckoutNotice } from "../checkout-notice";
import { MyServices } from "../my-services";
import { pendingCallbacksByService } from "@/lib/call-callbacks";
import { PageHeader, PageShell } from "@/components/page-shell";
import { getCatalog } from "@/lib/get-catalog";
import { isWaitlistMode } from "@/lib/launch-mode";
import { AddSolutionDialog } from "./add-solution-dialog";
import { ServiceCatalogGrid } from "./service-catalog-grid";
import { CATALOGUE_PATH } from "./paths";

export const generateMetadata = titleMetadata("myServices");

export default async function PrestationsPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string; clientServiceId?: string }>;
}) {
  const [{ active: organization }, params, t, labels] = await Promise.all([
    requireActiveOrganization(),
    searchParams,
    getTranslations("Dashboard.services"),
    getLabels(),
  ]);

  const [clientServices, subscriptions, canManage, services, callbacks] = await Promise.all([
    db.clientService.findMany({
      where: { organizationId: organization.id },
      include: { service: true },
      orderBy: { createdAt: "desc" },
    }),
    getMySubscriptions(organization.id),
    canManageOrganization(organization.id),
    getCatalog(),
    pendingCallbacksByService(organization.id),
  ]);
  const catalog = services.filter((s) => s.category === "COMMUNICATION");
  const myServices: MyServiceDTO[] = clientServices.map(toMyServiceDTO);
  const quotas = quotasByService(subscriptions);

  const checkoutStatus =
    params.checkout === "success" || params.checkout === "canceled"
      ? params.checkout
      : null;

  if (myServices.length === 0 && !checkoutStatus) redirect(CATALOGUE_PATH);

  const checkoutTarget = params.clientServiceId
    ? myServices.find((m) => m.clientServiceId === params.clientServiceId)
    : undefined;
  const checkoutNextStep = checkoutTarget ? labels.setupAction(checkoutTarget) : null;

  return (
    <PageShell size="wide">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <AddSolutionDialog>
            <p className="mb-4 text-sm text-muted-foreground">{t("catalog.vatNote")}</p>
            <ServiceCatalogGrid services={catalog} showDetails={!isWaitlistMode()} />
          </AddSolutionDialog>
        }
        className="mb-6"
      />

      {checkoutStatus && (
        <div className="mb-8">
          <CheckoutNotice
            status={checkoutStatus}
            serviceName={checkoutTarget?.name}
            initialStatus={checkoutTarget?.status}
            nextStep={
              checkoutNextStep && checkoutTarget
                ? {
                    cta: checkoutNextStep.cta,
                    href: `/dashboard/services/${checkoutTarget.clientServiceId}#${SETUP_ANCHOR}`,
                  }
                : null
            }
          />
        </div>
      )}

      <MyServices items={myServices} quotas={quotas} callbacks={callbacks} canManage={canManage} />
    </PageShell>
  );
}
