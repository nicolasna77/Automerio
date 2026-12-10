"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// « Ajouter une solution » : le catalogue s'ouvre dans une fenêtre, sans
// quitter la liste. Le contenu (grille du catalogue) est rendu côté serveur et
// passé en enfant ; choisir une solution mène à son écran d'activation.
export function AddSolutionDialog({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Dashboard.services");
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <Plus aria-hidden="true" data-icon="inline-start" />
        {t("add")}
      </DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 sm:max-w-3xl">
        <DialogHeader className="pr-10">
          <DialogTitle>{t("addDialog.title")}</DialogTitle>
          <DialogDescription>{t("catalog.description")}</DialogDescription>
        </DialogHeader>
        <div className="-mx-6 min-h-0 overflow-y-auto overscroll-contain px-6">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
