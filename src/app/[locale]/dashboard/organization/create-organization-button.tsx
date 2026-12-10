"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrganizationCreateDialog } from "@/components/organization-create-dialog";

// Action principale de la page Organisations : la fenêtre de création du
// sélecteur de la barre latérale ; la nouvelle organisation devient active.
export function CreateOrganizationButton() {
  const t = useTranslations("Dashboard.organization.list");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" data-icon="inline-start" />
        {t("create")}
      </Button>
      <OrganizationCreateDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
