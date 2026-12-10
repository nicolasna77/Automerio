"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrganizationManageDialog } from "@/components/organization-manage-dialog";
import type { OrganizationSummary } from "@/lib/organization";
import type { OrganizationTeam } from "@/lib/organization-team";

// « Réglages » de la page Organisation : la même fenêtre que celle du
// sélecteur de la barre latérale (avatar, nom, membres et invitations).
export function OrganizationSettingsButton({
  organization,
  team,
  canDelete,
}: {
  organization: OrganizationSummary;
  team: OrganizationTeam;
  canDelete: boolean;
}) {
  const t = useTranslations("Dashboard.organization");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Settings aria-hidden="true" data-icon="inline-start" />
        {t("settings")}
      </Button>
      <OrganizationManageDialog
        organization={organization}
        team={team}
        canDelete={canDelete}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
