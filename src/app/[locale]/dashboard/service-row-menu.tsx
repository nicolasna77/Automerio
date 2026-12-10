"use client";

import { useTranslations } from "next-intl";
import { EllipsisVertical, PhoneCall, Settings } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { canEditConfiguration, type MyServiceDTO } from "@/lib/catalog";
import { usePauseToggle } from "./pause-switch";

// Menu « ⋮ » d'une solution dans la liste : les réglages et l'interrupteur de
// l'assistant, regroupés pour alléger la ligne. L'état (actif, en pause) reste
// lisible hors du menu grâce au badge de statut. Rien quand aucune action
// n'est possible (solution sans réglage, membre non responsable).
// Sur la page d'une solution, « Réglages » a déjà son bouton dans l'en-tête :
// `withSettings` faux ne garde que l'assistant.
export function ServiceRowMenu({
  item,
  pausable,
  paused,
  withSettings = true,
  onTestCall,
}: {
  item: Pick<MyServiceDTO, "clientServiceId" | "name" | "status" | "service">;
  // Responsable de l'organisation et solution qui se met en pause.
  pausable: boolean;
  paused: boolean;
  withSettings?: boolean;
  // Page d'une solution téléphonique en service : « Tester votre assistant »
  // ouvre la fenêtre d'appel d'essai (rendue hors du menu, qui se referme).
  onTestCall?: () => void;
}) {
  const t = useTranslations("Dashboard.services.list.menu");
  const tSettings = useTranslations("Dashboard.services.settings");
  const toggle = usePauseToggle(item.clientServiceId, item.name, paused);
  const editable = withSettings && canEditConfiguration(item);
  if (!editable && !pausable && !onTestCall) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground"
            aria-label={t("label", { name: item.name })}
          >
            <EllipsisVertical aria-hidden="true" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-60">
        {editable && (
          <DropdownMenuItem render={<Link href={`/dashboard/services/${item.clientServiceId}/configuration`} />}>
            <Settings aria-hidden="true" />
            {tSettings("label")}
          </DropdownMenuItem>
        )}
        {onTestCall && (
          <DropdownMenuItem onClick={onTestCall}>
            <PhoneCall aria-hidden="true" />
            {t("testCall")}
          </DropdownMenuItem>
        )}
        {(editable || onTestCall) && pausable && <DropdownMenuSeparator />}
        {pausable && (
          <DropdownMenuCheckboxItem
            checked={!toggle.paused}
            onCheckedChange={toggle.setRunning}
            disabled={toggle.pending}
          >
            <span className="flex min-w-0 flex-col">
              {t("assistant")}
              <span className="text-xs font-normal text-muted-foreground">
                {toggle.paused ? t("assistantOff") : t("assistantOn")}
              </span>
            </span>
          </DropdownMenuCheckboxItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
