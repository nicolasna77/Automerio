"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { PhoneCall, PhoneIncoming } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestTestCallAction } from "./test-call-actions";

// Appel d'essai, dans une fenêtre ouverte depuis le menu « ⋮ » de l'en-tête
// d'une solution : le client saisit son numéro, l'assistant l'appelle avec
// les réglages actuels. Le formulaire repart de zéro à chaque ouverture.
export function TestCallDialog({
  clientServiceId,
  open,
  onOpenChange,
}: {
  clientServiceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("Dashboard.service.testCall");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {open && <TestCallForm clientServiceId={clientServiceId} />}
      </DialogContent>
    </Dialog>
  );
}

function TestCallForm({ clientServiceId }: { clientServiceId: string }) {
  const t = useTranslations("Dashboard.service.testCall");
  const phoneId = useId();
  const errorId = useId();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [called, setCalled] = useState<{ displayNumber: string; remaining: number } | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // Bouton toujours actif : un champ vide est expliqué à l'envoi, le focus
    // revient sur le champ, plutôt qu'un bouton grisé sans raison donnée.
    if (phone.trim() === "") {
      setError(t("phoneRequired"));
      inputRef.current?.focus();
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await requestTestCallAction(clientServiceId, phone);
      if (result.ok) setCalled(result.data);
      else {
        setError(result.error);
        inputRef.current?.focus();
      }
    });
  }

  return (
    <div>
        {called ? (
          <div role="status" className="flex items-start gap-3 rounded-2xl bg-primary/5 p-4">
            <PhoneIncoming className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-medium text-foreground">{t("ringing")}</p>
              <p className="mt-1 text-muted-foreground">
                {t("calling", { number: called.displayNumber })}{" "}
                {called.remaining > 0 ? t("remaining", { count: called.remaining }) : t("lastOne")}
              </p>
              {called.remaining > 0 && (
                <Button type="button" variant="link" size="sm" className="mt-1 h-auto p-0" onClick={() => setCalled(null)}>
                  {t("again")}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor={phoneId}>{t("phoneLabel")}</Label>
              {/* Fenêtre étroite : le champ et le bouton s'empilent,
                  l'exemple de numéro reste lisible en entier. */}
              <div className="flex flex-col gap-2">
                <Input
                  ref={inputRef}
                  id={phoneId}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder={t("phonePlaceholder")}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorId : undefined}
                  disabled={isPending}
                  autoFocus
                />
                <Button type="submit" loading={isPending}>
                  {!isPending && <PhoneCall aria-hidden="true" data-icon="inline-start" />}
                  {t("callMe")}
                </Button>
              </div>
            </div>
            {error && (
              <p id={errorId} role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </form>
        )}
    </div>
  );
}
