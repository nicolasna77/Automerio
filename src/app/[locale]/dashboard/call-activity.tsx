"use client";

import { useLabels } from "@/hooks/use-labels";
import { useEffect, useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@/lib/toast";
import { AlertTriangle, BellRing, CalendarDays, Check, ChevronDown, ListChecks, Phone, PhoneCall, PhoneIncoming, PhoneMissed, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { unwrap } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/utils";
import { setCallHandledAction } from "./call-actions";
import { pollWhileVisible } from "@/lib/poll-while-visible";
import { PollingStatus } from "@/components/polling-status";
import { formatFrenchPhone } from "@/lib/phone-format";
import { parisDayKey } from "@/lib/paris-day";

const POLL_INTERVAL_MS = 5_000;

type InProgressCall = {
  id: string;
  startedAt: string;
  fromNumber: string | null;
};

type CallSummary = {
  reason: string | null;
  summary: string | null;
  followUp: string | null;
  callerName: string | null;
  urgent: boolean;
};

type RecentCall = {
  id: string;
  occurredAt: string;
  durationSec: number | null;
  fromNumber: string | null;
  outcome: string | null;
  endedReason: string | null;
  // Appel non décroché (assistant en pause, forfait épuisé) : pas de résumé.
  missed: boolean;
  missedReason: "paused" | "quota" | null;
  summary: CallSummary | null;
  quote: QuoteRequest | null;
  handled: boolean;
};

type QuoteRequest = {
  workType: string;
  address: string | null;
  urgent: boolean;
  preferredSlot: string | null;
  details: string | null;
};

type CallsResponse = {
  inProgress: InProgressCall[];
  recent: RecentCall[];
  pendingCount: number;
  days: { day: string; count: number }[];
  // Vrai quand la liste filtrée a été coupée à sa limite.
  truncated?: boolean;
};

export type StatusFilter = "all" | "todo" | "done";

const STATUS_FILTERS: StatusFilter[] = ["all", "todo", "done"];

const ALL_DAYS = "all";

type CallsT = ReturnType<typeof useTranslations<"Dashboard.calls">>;

type TranscriptTurn = { speaker: "caller" | "assistant"; text: string };

const OUTCOMES = ["appointment_booked", "order_taken", "transferred", "message_taken", "no_action"] as const;
type Outcome = (typeof OUTCOMES)[number];
const isOutcome = (value: string): value is Outcome => (OUTCOMES as readonly string[]).includes(value);

function formatDuration(seconds: number | null, t: CallsT): string {
  if (seconds === null) return t("duration.unknown");
  if (seconds < 60) return t("duration.seconds", { seconds });
  return t("duration.minutes", { minutes: Math.floor(seconds / 60), seconds: String(seconds % 60).padStart(2, "0") });
}

function formatElapsed(startedAt: string, t: CallsT): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  return formatDuration(seconds, t);
}

// Heure de l'appel, en heure de Paris : le jour est dans l'intertitre du
// groupe.
function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
}

function OutcomeBadge({ outcome }: { outcome: string | null }) {
  const t = useTranslations("Dashboard.calls.outcomes");
  if (!outcome) return null;
  return (
    <Badge variant={outcome === "no_action" ? "outline" : "secondary"} className="shrink-0">
      {isOutcome(outcome) ? t(outcome) : outcome}
    </Badge>
  );
}

function Transcript({ clientServiceId, callId }: { clientServiceId: string; callId: string }) {
  const t = useTranslations("Dashboard.calls.transcript");
  const [state, setState] = useState<
    { status: "loading" } | { status: "error" } | { status: "ready"; turns: TranscriptTurn[] }
  >({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/client-services/${clientServiceId}/calls/${callId}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((json: { transcript: TranscriptTurn[] }) => {
        if (!cancelled) setState({ status: "ready", turns: json.transcript });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [clientServiceId, callId]);

  if (state.status === "loading") {
    return (
      <div role="status" aria-label={t("loading")} className="space-y-2">
        <Skeleton className="h-8 w-3/4 rounded-2xl" />
        <Skeleton className="ml-auto h-8 w-2/3 rounded-2xl" />
      </div>
    );
  }
  if (state.status === "error") {
    return <p className="text-sm text-muted-foreground">{t("error")}</p>;
  }
  if (state.turns.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("empty")}</p>;
  }

  return (
    <ol aria-label={t("label")} className="space-y-2">
      {state.turns.map((turn, index) => (
        <li key={index} className={cn("flex", turn.speaker === "assistant" ? "justify-end" : "justify-start")}>
          <p
            className={cn(
              "max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-snug",
              turn.speaker === "assistant"
                ? "rounded-br-md bg-primary/10 text-foreground"
                : "rounded-bl-md bg-muted text-foreground"
            )}
          >
            <span className="sr-only">{turn.speaker === "assistant" ? t("assistant") : t("caller")}</span>
            {turn.text}
          </p>
        </li>
      ))}
    </ol>
  );
}

function RecentCallItem({
  call,
  clientServiceId,
  expanded,
  onToggle,
}: {
  call: RecentCall;
  clientServiceId: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("Dashboard.calls");
  const panelId = useId();
  const [showTranscript, setShowTranscript] = useState(false);
  const [handledOverride, setHandledOverride] = useState<boolean | null>(null);
  const [isPending, startTransition] = useTransition();
  if (handledOverride !== null && !isPending && call.handled === handledOverride) {
    setHandledOverride(null);
  }
  const handled = handledOverride ?? call.handled;
  const name = call.summary?.callerName ?? null;
  const number = call.fromNumber ? formatFrenchPhone(call.fromNumber) : null;
  // Le titre dit pourquoi on a appelé ; à défaut, qui a appelé.
  const hasReason = call.missed || Boolean(call.summary?.reason);
  const title = call.missed ? t("missed.title") : (call.summary?.reason ?? name ?? number ?? t("hiddenNumber"));
  const hasDetail = call.summary !== null || call.quote !== null || call.missed;
  const expectsCallback = call.missed || Boolean(call.summary?.followUp);
  const needsCallback = expectsCallback && !handled;

  function toggleHandled() {
    const next = !handled;
    setHandledOverride(next);
    startTransition(async () => {
      try {
        unwrap(await setCallHandledAction(clientServiceId, call.id, next));
      } catch (err) {
        setHandledOverride(null);
        toast.error(getErrorMessage(err, t("updateError")));
      }
    });
  }

  const callBackLink = call.fromNumber && (
    <a href={`tel:${call.fromNumber}`} className={buttonVariants({ size: "sm" })}>
      <Phone aria-hidden="true" data-icon="inline-start" />
      {t("callBack")}
    </a>
  );

  const header = (
    <>
      {call.missed ? (
        <PhoneMissed className="mt-0.5 size-4 shrink-0 text-attention" aria-hidden="true" />
      ) : (
        <PhoneIncoming className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="font-medium text-foreground">{title}</span>
          <span className="font-mono text-[13px] tabular-nums text-muted-foreground">
            {formatTime(call.occurredAt)}
            {!call.missed && ` · ${formatDuration(call.durationSec, t)}`}
          </span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
          {/* Qui a appelé, quand le titre est le motif : le nom, puis le
              numéro (à portée de main pour rappeler). */}
          {hasReason && name && <span>{name}</span>}
          {number && (hasReason || name) && <span className="font-mono tabular-nums">{number}</span>}
          {hasReason && !name && !number && <span>{t("hiddenNumber")}</span>}
          {/* Urgence détectée par le résumé : mot et icône, pas la seule couleur. */}
          {call.summary?.urgent && (
            <Badge variant="attention" className="shrink-0">
              <AlertTriangle aria-hidden="true" />
              {t("urgent")}
            </Badge>
          )}
          <OutcomeBadge outcome={call.outcome} />
          {call.quote && (
            <Badge variant="outline" className="shrink-0">
              {t("quote.badge")}
            </Badge>
          )}
          {needsCallback && (
            <Badge variant="attention" className="shrink-0">
              {t("toCallBack")}
            </Badge>
          )}
          {handled && expectsCallback && (
            <Badge variant="outline" className="shrink-0">
              {t("handled")}
            </Badge>
          )}
        </span>
      </span>
    </>
  );

  return (
    <li className={cn("rounded-lg transition-colors", expanded && "bg-muted/40")}>
      <div className="flex">
        {hasDetail ? (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={onToggle}
            className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg px-2 py-3 text-left text-sm transition-colors hover:bg-muted/50 focus-visible:focus-ring active:bg-muted active:duration-0"
          >
            {header}
            <ChevronDown
              className={cn(
                "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
                expanded && "rotate-180"
              )}
              aria-hidden="true"
            />
            <span className="sr-only">{expanded ? t("hideDetail") : t("showDetail")}</span>
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-start gap-2.5 px-2 py-3 text-sm">{header}</div>
        )}
      </div>

      {/* Le détail se déplie depuis sa ligne, au rythme du chevron (200 ms,
          sans rebond) ; transition CSS, donc interruptible : un second clic
          repart de la hauteur affichée. « Réduire les animations » garde un
          simple fondu. Replié, il est inerte (ni focus ni lecteur d'écran). */}
      {hasDetail && (
        <div
          id={panelId}
          inert={!expanded}
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-opacity",
            expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="space-y-3 px-2 pt-1 pb-4 text-sm sm:pl-8.5">
              {call.summary?.summary && <p className="leading-relaxed text-foreground">{call.summary.summary}</p>}
              {call.quote && <QuoteDetail quote={call.quote} t={t} />}
              {call.missed && <p className="text-foreground">{t(`missed.reason.${call.missedReason ?? "paused"}`)}</p>}
              {call.summary?.followUp && (
                <p className="flex items-start gap-2 rounded-lg bg-attention/10 px-3 py-2 text-foreground">
                  <ListChecks className="mt-0.5 size-4 shrink-0 text-attention" aria-hidden="true" />
                  <span>
                    <span className="font-medium">{t("todo")}</span>
                    {call.summary.followUp}
                  </span>
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {callBackLink}
                <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={toggleHandled}>
                  {handled ? (
                    <>
                      <RotateCcw aria-hidden="true" data-icon="inline-start" />
                      {t("reopen")}
                    </>
                  ) : (
                    <>
                      <Check aria-hidden="true" data-icon="inline-start" />
                      {t("markHandled")}
                    </>
                  )}
                </Button>
                {!call.missed && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-expanded={showTranscript}
                    onClick={() => setShowTranscript((value) => !value)}
                  >
                    {showTranscript ? t("transcript.hide") : t("transcript.show")}
                  </Button>
                )}
              </div>
              {showTranscript && <Transcript clientServiceId={clientServiceId} callId={call.id} />}
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

// Appels regroupés par jour (heure de Paris), du plus récent au plus ancien :
// la liste arrive déjà triée, on coupe à chaque changement de jour.
function groupByDay(calls: RecentCall[]): { day: string; calls: RecentCall[] }[] {
  const groups: { day: string; calls: RecentCall[] }[] = [];
  for (const call of calls) {
    const day = parisDayKey(new Date(call.occurredAt));
    const last = groups.at(-1);
    if (last?.day === day) last.calls.push(call);
    else groups.push({ day, calls: [call] });
  }
  return groups;
}

// `initialStatus` : « todo » quand des appels attendent un geste, pour
// ouvrir la liste sur eux.
export function CallActivity({
  clientServiceId,
  initialStatus = "all",
}: {
  clientServiceId: string;
  initialStatus?: StatusFilter;
}) {
  const t = useTranslations("Dashboard.calls");
  const labels = useLabels();
  const [data, setData] = useState<CallsResponse | null>(null);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set());
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [day, setDay] = useState<string>(ALL_DAYS);
  // Vrai entre un changement de filtre et l'arrivée de la liste filtrée.
  const [filtering, setFiltering] = useState(false);
  // Vrai quand l'actualisation échoue ou que le réseau est coupé.
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const query = new URLSearchParams();
    if (status !== "all") query.set("status", status);
    if (day !== ALL_DAYS) query.set("day", day);
    const search = query.toString();
    const url = `/api/client-services/${clientServiceId}/calls${search ? `?${search}` : ""}`;

    async function poll() {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          if (!cancelled) setFiltering(false);
          return false;
        }
        const json: CallsResponse = await res.json();
        if (!cancelled) {
          setData(json);
          setFiltering(false);
        }
      } catch {
        if (!cancelled) setFiltering(false);
        return false;
      }
    }

    const stopPolling = pollWhileVisible(poll, POLL_INTERVAL_MS, setStalled, true);
    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [clientServiceId, status, day]);

  function changeStatus(next: StatusFilter) {
    if (next === status) return;
    setFiltering(true);
    setStatus(next);
  }

  function changeDay(next: string) {
    if (next === day) return;
    setFiltering(true);
    setDay(next);
  }

  function resetFilters() {
    setFiltering(true);
    setStatus("all");
    setDay(ALL_DAYS);
  }

  function toggle(callId: string) {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(callId)) next.delete(callId);
      else next.add(callId);
      return next;
    });
  }

  if (!data) {
    return (
      <div className="space-y-2">
        <PollingStatus stalled={stalled} />
        <div role="status" aria-label={t("loading")} className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-14 w-full rounded-2xl" />
          <Skeleton className="h-14 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PollingStatus stalled={stalled} />
      {data.inProgress.length > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-primary"
            />
            {t("inProgress", { count: data.inProgress.length })}
          </h3>
          <ul className="divide-y divide-border">
            {data.inProgress.map((call) => (
              <li key={call.id} className="flex items-center justify-between gap-2 px-2 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  <PhoneCall className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  {call.fromNumber ? (
                    <span className="font-mono tabular-nums">{formatFrenchPhone(call.fromNumber)}</span>
                  ) : (
                    t("hiddenNumber")
                  )}
                </span>
                <span className="font-mono text-[13px] tabular-nums text-muted-foreground">
                  {formatElapsed(call.startedAt, t)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label={t("filters.label")} className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((filter) => (
              <Button
                key={filter}
                type="button"
                size="sm"
                variant={status === filter ? "secondary" : "ghost"}
                aria-pressed={status === filter}
                onClick={() => changeStatus(filter)}
              >
                {/* « À traiter » = les appels à rappeler : la cloche le
                    signale, comme le bandeau de la vue d'ensemble. */}
                {filter === "todo" && <BellRing aria-hidden="true" data-icon="inline-start" />}
                {t(`filters.${filter}`)}
                {filter === "todo" && data.pendingCount > 0 && (
                  <Badge variant="attention" className="ml-0.5 tabular-nums">
                    {data.pendingCount}
                  </Badge>
                )}
              </Button>
            ))}
          </div>
          <CallDayPicker day={day} days={data.days} onChange={changeDay} />
        </div>

        <p role="status" className="sr-only">
          {filtering
            ? t("updating")
            : data.truncated
              ? t("mostRecent", { count: data.recent.length })
              : t("inList", { count: data.recent.length })}
        </p>
        {data.truncated && !filtering && (
          <p className="mb-2 text-[13px] text-muted-foreground">
            {t("truncatedHint", { count: data.recent.length })}
          </p>
        )}

        {data.recent.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm">
            <p className="text-muted-foreground">
              {(() => {
                const empty = status === "todo" ? t("emptyTodo") : status === "done" ? t("emptyDone") : t("emptyAll");
                return day !== ALL_DAYS ? t("emptyForDay", { empty, day: labels.dayPhrase(day) }) : t("emptyNow", { empty });
              })()}
            </p>
            {(status !== "all" || day !== ALL_DAYS) && (
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={resetFilters}>
                {t("seeAll")}
              </Button>
            )}
          </div>
        ) : (
          <div className={cn("space-y-5 transition-opacity", filtering && "opacity-60")} aria-busy={filtering}>
            {groupByDay(data.recent).map((group) => (
              <section key={group.day} aria-labelledby={`calls-day-${group.day}`}>
                <h3 id={`calls-day-${group.day}`} className="mb-1 px-2 text-[13px] font-medium text-muted-foreground">
                  {labels.dayLabel(group.day)}
                </h3>
                <ul className="divide-y divide-border">
                  {group.calls.map((call) => (
                    <RecentCallItem
                      key={call.id}
                      call={call}
                      clientServiceId={clientServiceId}
                      expanded={expandedIds.has(call.id)}
                      onToggle={() => toggle(call.id)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Filtre par jour : un bouton qui ouvre le calendrier. Seuls les jours qui
// ont des appels (60 derniers jours, heure de Paris) sont choisissables et
// portent un point ; leur nom lu à voix haute donne le nombre d'appels. Un
// second clic sur le jour choisi, ou « Tous les jours », retire le filtre.
function CallDayPicker({
  day,
  days,
  onChange,
}: {
  day: string;
  days: { day: string; count: number }[];
  onChange: (day: string) => void;
}) {
  const t = useTranslations("Dashboard.calls");
  const labels = useLabels();
  const [open, setOpen] = useState(false);
  const counts = new Map(days.map((entry) => [entry.day, entry.count]));
  // Clés « AAAA-MM-JJ » (jour de Paris) ↔ dates locales du calendrier.
  const toDate = (key: string) => {
    const [year, month, date] = key.split("-").map(Number);
    return new Date(year, month - 1, date);
  };
  const toKey = (date: Date) => format(date, "yyyy-MM-dd");
  const today = toDate(parisDayKey(new Date()));
  const selected = day === ALL_DAYS ? undefined : toDate(day);
  // Ouvert sur le jour choisi, sinon sur le mois du dernier appel.
  const lastDay = days.reduce<string | null>((latest, entry) => (latest === null || entry.day > latest ? entry.day : latest), null);

  function choose(next: string) {
    onChange(next);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button type="button" variant="outline" size="sm" className="min-w-44 justify-start font-normal">
            <CalendarDays className="text-muted-foreground" aria-hidden="true" data-icon="inline-start" />
            <span className="sr-only">{t("dayFilterLabel")} : </span>
            {day === ALL_DAYS ? t("allDays") : labels.dayLabel(day)}
          </Button>
        }
      />
      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          mode="single"
          locale={fr}
          selected={selected}
          defaultMonth={selected ?? (lastDay ? toDate(lastDay) : today)}
          startMonth={new Date(today.getFullYear(), today.getMonth() - 2, 1)}
          endMonth={today}
          disabled={(date) => !counts.has(toKey(date))}
          modifiers={{ hasCalls: days.map((entry) => toDate(entry.day)) }}
          modifiersClassNames={{
            hasCalls:
              "relative after:pointer-events-none after:absolute after:bottom-1 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-primary after:content-['']",
          }}
          labels={{
            labelDayButton: (date) => {
              const count = counts.get(toKey(date));
              const label = format(date, "EEEE d MMMM", { locale: fr });
              return count ? t("dayWithCalls", { day: label, count }) : label;
            },
          }}
          onSelect={(date) => choose(date ? toKey(date) : ALL_DAYS)}
        />
        {day !== ALL_DAYS && (
          <div className="border-t border-border p-2">
            <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => choose(ALL_DAYS)}>
              {t("allDays")}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

// Demande de devis notée pendant l'appel : fiche « libellé / valeur ».
function QuoteDetail({ quote, t }: { quote: QuoteRequest; t: CallsT }) {
  const rows: [string, string | null][] = [
    [t("quote.work"), quote.workType],
    [t("quote.address"), quote.address],
    [t("quote.urgency"), quote.urgent ? t("quote.urgentYes") : t("quote.urgentNo")],
    [t("quote.slot"), quote.preferredSlot],
    [t("quote.details"), quote.details],
  ];
  return (
    <div className="border-l-2 border-border pl-3">
      <p className="font-medium text-foreground">{t("quote.title")}</p>
      <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="[overflow-wrap:anywhere] text-foreground">{value}</dd>
            </div>
          ))}
      </dl>
    </div>
  );
}
