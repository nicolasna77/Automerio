"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { CalendarClock, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { unwrap } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/utils";
import { parisDayKey } from "@/lib/paris-day";
import { cancelBookingAction, rescheduleBookingAction } from "@/app/[locale]/dashboard/booking-actions";

// Heure de Paris d'un instant, « 14:30 ».
function parisTime(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

// Fiche d'un rendez-vous à venir : le déplacer ou l'annuler, avec les mêmes
// effets qu'au téléphone (agenda relié, SMS au client final, webhook).
export function BookingChangePanel({ bookingId, date, onDone }: { bookingId: string; date: Date; onDone: () => void }) {
  const t = useTranslations("Workspace.calendar.change");
  const tCommon = useTranslations("Common");
  const [moving, setMoving] = useState(false);
  const [day, setDay] = useState(() => parisDayKey(date));
  const [time, setTime] = useState(() => parisTime(date));
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [isPending, startTransition] = useTransition();
  const dayId = useId();
  const timeId = useId();
  const errorId = useId();

  function handleMove(event: FormEvent) {
    event.preventDefault();
    setFieldError(null);
    startTransition(async () => {
      try {
        const { released } = unwrap(await rescheduleBookingAction(bookingId, day, time));
        toast.success(released ? t("moved") : t("movedNotReleased"));
        onDone();
      } catch (error) {
        setFieldError(getErrorMessage(error));
        document.getElementById(dayId)?.focus();
      }
    });
  }

  function handleCancel() {
    startTransition(async () => {
      try {
        unwrap(await cancelBookingAction(bookingId));
        toast.success(t("canceled"));
        setConfirmCancel(false);
        onDone();
      } catch (error) {
        toast.error(getErrorMessage(error));
        setConfirmCancel(false);
      }
    });
  }

  return (
    <>
      {moving ? (
        <form onSubmit={handleMove} className="space-y-3 border-t border-border pt-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={dayId}>{t("day")}</Label>
              <Input
                id={dayId}
                type="date"
                required
                min={parisDayKey(new Date())}
                value={day}
                onChange={(event) => setDay(event.target.value)}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={fieldError ? errorId : undefined}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={timeId}>{t("time")}</Label>
              <Input
                id={timeId}
                type="time"
                required
                step={300}
                value={time}
                onChange={(event) => setTime(event.target.value)}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={fieldError ? errorId : undefined}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t("moveHint")}</p>
          {fieldError && (
            <p id={errorId} className="text-sm text-destructive">
              {fieldError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => {
                setMoving(false);
                setFieldError(null);
              }}
            >
              {tCommon("cancel")}
            </Button>
            <Button type="submit" loading={isPending}>
              {t("save")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirmCancel(true)}>
            <X aria-hidden="true" data-icon="inline-start" />
            {t("cancel")}
          </Button>
          <Button type="button" variant="outline" onClick={() => setMoving(true)}>
            <CalendarClock aria-hidden="true" data-icon="inline-start" />
            {t("move")}
          </Button>
        </div>
      )}

      <AlertDialog open={confirmCancel} onOpenChange={(open) => !isPending && setConfirmCancel(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirmDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>{t("keep")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleCancel} loading={isPending}>
              {t("confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
