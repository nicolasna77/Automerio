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
import { OrganizationSettingsButton } from "./organization-settings-button";
import { OrganizationPicker } from "./organization-picker";

export const generateMetadata = titleMetadata("organization");

export default async function OrganisationPage() {
  const [session, { active: organization, organizations }, t, labels] = await Promise.all([
    requireUser(),
    requireActiveOrganization(),
    getTranslations("Dashboard.organization"),
    getLabels(),
  ]);

  const team = await getOrganizationTeam(organization.id, session.user.id);
  const { members, invitations, myRole, canManage, canTransfer } = team;
  const isAlone = members.length === 1 && invitations.length === 0;

  return (
    <PageShell size="content">
      <PageHeader
        title={t("title")}
        description={
          <>
            <div className="flex flex-wrap items-center gap-2">
              <OrganizationPicker active={organization} organizations={organizations} />
              {myRole && <Badge variant="secondary">{t("you", { role: labels.role(myRole) })}</Badge>}
            </div>
            <p className="mt-2">{t("description")}</p>
          </>
        }
        actions={
          <OrganizationSettingsButton
            organization={organization}
            team={team}
            canDelete={organizations.length > 1}
          />
        }
      />

      <div className="space-y-10">
        <section aria-labelledby="team" className="space-y-3">
          <SectionTitle id="team" count={members.length}>
            {t("team")}
          </SectionTitle>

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
