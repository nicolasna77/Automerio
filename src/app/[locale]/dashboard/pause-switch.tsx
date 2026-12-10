"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { unwrap } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/utils";
import { setServicePaused } from "@/app/[locale]/dashboard/actions";

// Mise en pause d'une solution, partagée par le menu « ⋮ » de la liste et la
// carte Assistant de la page : état optimiste, action serveur, toasts.
export function usePauseToggle(clientServiceId: string, name: string, paused: boolean) {
  const t = useTranslations("Dashboard.services.list.pause");
  const [pending, startTransition] = useTransition();
  const [optimisticPaused, setOptimisticPaused] = useOptimistic(paused);

  function setRunning(running: boolean) {
    startTransition(async () => {
      setOptimisticPaused(!running);
      try {
        unwrap(await setServicePaused(clientServiceId, !running));
        // revalidatePath, dans l'action, renvoie déjà la page à jour.
        toast.success(running ? t("resumedToast", { name }) : t("pausedToast", { name }));
      } catch (err) {
        toast.error(getErrorMessage(err, t("error")));
      }
    });
  }

  return { paused: optimisticPaused, pending, setRunning };
}
