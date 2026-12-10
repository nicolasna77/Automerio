import { getLabels } from "@/lib/labels-server";
import { titleMetadata } from "@/i18n/metadata";
import { UserPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, PageShell } from "@/components/page-shell";
import { EmptyState } from "@/components/empty-state";
import { requireUser } from "@/lib/session";
import { requireActiveOrganization } from "@/lib/organization";
import { getOrganizationTeam } from "@/lib/organization-team";
import { TeamMembers } from "./team-members";
import { PendingInvitations } from "./pending-invitations";
import { OrganizationsList, type OrganizationRow } from "./organizations-list";
import { CreateOrganizationButton } from "./create-organization-button";
import { db } from "@/lib/db";

export const generateMetadata = titleMetadata("organization");

export default async function OrganisationPage() {
  const [session, { active: organization, organizations }, t, labels] = await Promise.all([
    requireUser(),
    requireActiveOrganization(),
    getTranslations("Dashboard.organization"),
    getLabels(),
  ]);

  // Une ligne par organisation du client : son équipe (pour la fenêtre de
  // réglages) et ses solutions non résiliées (qui empêchent la suppression).
  // Seules les organisations dont il est membre : requireActiveOrganization.
  const [teams, serviceCounts] = await Promise.all([
    Promise.all(organizations.map((org) => getOrganizationTeam(org.id, session.user.id))),
    db.clientService.groupBy({
      by: ["organizationId"],
      where: { organizationId: { in: organizations.map((org) => org.id) }, status: { not: "CANCELED" } },
      _count: { _all: true },
    }),
  ]);
  const rows: OrganizationRow[] = organizations.map((org, index) => ({
    organization: org,
    team: teams[index],
    serviceCount: serviceCounts.find((group) => group.organizationId === org.id)?._count._all ?? 0,
  }));
  // L'organisation affichée fait toujours partie de la liste.
  const team = rows.find((row) => row.organization.id === organization.id)?.team ?? teams[0];
  const { members, invitations, myRole, canManage, canTransfer } = team;
  const isAlone = members.length === 1 && invitations.length === 0;

  return (
    <PageShell size="content">
      <PageHeader title={t("title")} description={t("list.description")} actions={<CreateOrganizationButton />} />

      <div className="space-y-10">
        <section aria-labelledby="organizations" className="space-y-3">
          <SectionTitle id="organizations" count={rows.length}>
            {t("list.title")}
          </SectionTitle>
          <OrganizationsList rows={rows} activeId={organization.id} />
        </section>

        {/* L'équipe de l'organisation affichée ; les autres se gèrent depuis
            leurs réglages (menu « ⋮ » de leur ligne). */}
        <section aria-labelledby="team" className="space-y-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <SectionTitle id="team" count={members.length}>
                {t("teamOf", { name: organization.name })}
              </SectionTitle>
              {myRole && <Badge variant="secondary">{t("you", { role: labels.role(myRole) })}</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{t("description")}</p>
          </div>

          {isAlone ? (
            <EmptyState
              icon={UserPlus}
              title={t("alone.title")}
              description={canManage ? t("alone.manager") : t("alone.member")}
            />
          ) : (
            <Card>
              <CardContent>
                <TeamMembers
                  organizationId={organization.id}
                  canManage={canManage}
                  canTransfer={canTransfer}
                  members={members}
                />
              </CardContent>
            </Card>
          )}
        </section>

        {invitations.length > 0 && (
          <section aria-labelledby="invitations" className="space-y-3">
            <SectionTitle id="invitations" count={invitations.length}>
              {t("pending")}
            </SectionTitle>
            <Card>
              <CardContent>
                <PendingInvitations
                  organizationId={organization.id}
                  canManage={canManage}
                  invitations={invitations}
                />
              </CardContent>
            </Card>
          </section>
        )}

      </div>
    </PageShell>
  );
}

function SectionTitle({
  id,
  count,
  children,
}: {
  id: string;
  count?: number;
  children: React.ReactNode;
}) {
  const t = useTranslations("Dashboard.organization");
  return (
    <h2 id={id} className="flex items-center gap-2 text-lg font-semibold text-foreground">
      {children}
      {count !== undefined && (
        <span className="text-sm font-normal tabular-nums text-muted-foreground">
          {t("count", { count })}
        </span>
      )}
    </h2>
  );
}
