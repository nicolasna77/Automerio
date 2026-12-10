"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightLeft, EllipsisVertical, Settings, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrganizationAvatar } from "@/components/organization-avatar";
import { OrganizationDeleteDialog, OrganizationManageDialog } from "@/components/organization-manage-dialog";
import { useLabels } from "@/hooks/use-labels";
import { useSwitchOrganization } from "@/hooks/use-switch-organization";
import type { OrganizationSummary } from "@/lib/organization";
import type { OrganizationTeam } from "@/lib/organization-team";

export type OrganizationRow = {
  organization: OrganizationSummary;
  team: OrganizationTeam;
  // Solutions non résiliées : affichées, et elles empêchent la suppression.
  serviceCount: number;
};

// Toutes les organisations du client, une ligne chacune : avatar, nom, son
// rôle, membres et solutions. « Ouvrir » en fait l'organisation affichée
// partout ; le menu « ⋮ » ouvre ses réglages (la fenêtre du sélecteur de la
// barre latérale) et, pour le propriétaire, la suppression.
export function OrganizationsList({ rows, activeId }: { rows: OrganizationRow[]; activeId: string }) {
  const t = useTranslations("Dashboard.organization.list");
  const { switchTo, switchingId } = useSwitchOrganization(activeId);
  return (
    <Card className="gap-0 py-0">
      <ul aria-label={t("label")} className="divide-y divide-border">
        {rows.map((row) => (
          <OrganizationItem
            key={row.organization.id}
            row={row}
            active={row.organization.id === activeId}
            onlyOne={rows.length === 1}
            switching={switchingId === row.organization.id}
            busy={switchingId !== null}
            onOpen={() => void switchTo(row.organization.id)}
          />
        ))}
      </ul>
    </Card>
  );
}

function OrganizationItem({
  row,
  active,
  onlyOne,
  switching,
  busy,
  onOpen,
}: {
  row: OrganizationRow;
  active: boolean;
  onlyOne: boolean;
  switching: boolean;
  busy: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("Dashboard.organization.list");
  const tErrors = useTranslations("Actions");
  const labels = useLabels();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { organization, team, serviceCount } = row;
  const isOwner = team.myRole === "owner";
  // Dit avant de confirmer, plutôt qu'un refus après coup.
  const blockedReason = onlyOne
    ? tErrors("keepOneOrganization")
    : serviceCount > 0
      ? tErrors("organizationHasServices")
      : null;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <OrganizationAvatar name={organization.name} logo={organization.logo} className="size-9 shrink-0 text-sm" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium break-words text-foreground">{organization.name}</span>
            {active && <Badge variant="secondary">{t("active")}</Badge>}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {[
              team.myRole ? labels.role(team.myRole) : null,
              t("members", { count: team.members.length }),
              t("services", { count: serviceCount }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-1">
        {!active && (
          <Button type="button" variant="outline" size="sm" loading={switching} disabled={busy} onClick={onOpen}>
            <ArrowRightLeft aria-hidden="true" data-icon="inline-start" />
            {t("open")}
            <span className="sr-only"> {organization.name}</span>
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground"
                aria-label={t("menu", { name: organization.name })}
              >
                <EllipsisVertical aria-hidden="true" />
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
              <Settings aria-hidden="true" />
              {team.canManage ? t("edit") : t("view")}
            </DropdownMenuItem>
            {isOwner && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
                  <Trash2 aria-hidden="true" />
                  {t("delete")}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Hors du menu, qui se referme au clic. */}
      <OrganizationManageDialog
        organization={organization}
        team={team}
        canDelete={!blockedReason}
        deleteBlockedReason={blockedReason}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
      {isOwner && (
        <OrganizationDeleteDialog
          organization={organization}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          blockedReason={blockedReason}
        />
      )}
    </li>
  );
}
