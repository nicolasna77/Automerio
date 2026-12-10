"use client";

import { useTranslations } from "next-intl";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import type { OverviewActivity } from "@/lib/overview-activity";
import { ServiceActivity } from "./service-activity";

// Les graphiques de la vue d'ensemble reprennent la carte « Activité » d'une
// solution (onglets 1 jour / 7 jours / 30 jours, courbe), pour toute
// l'organisation : appels reçus, réponses de l'assistant. Puis, sur 30 jours,
// deux cartes de la même allure : ce que l'assistant a fait des appels
// (jauges, comme le quota) et l'heure où ils arrivent (courbe).
// Chaque graphique est doublé d'une liste lue par les lecteurs d'écran.
export function OverviewActivityCharts({
  activity,
  showCalls,
  showReplies,
}: {
  activity: OverviewActivity;
  showCalls: boolean;
  showReplies: boolean;
}) {
  const t = useTranslations("Dashboard.overview.activity");
  return (
    <section aria-labelledby="overview-activity-heading" className="@container/activity space-y-3">
      <h2 id="overview-activity-heading" className="text-base font-semibold text-foreground">
        {t("title")}
      </h2>
      <div className="grid gap-4 @3xl/activity:grid-cols-2">
        {/* Seule sur sa ligne, une carte prend toute la largeur. */}
        {showCalls && (
          <div className={cn("grid min-w-0", !showReplies && "@3xl/activity:col-span-2")}>
            <ServiceActivity
              activity={activity.calls}
              channel="calls"
              title={t("calls")}
              headingId="overview-calls-heading"
              headingLevel="h3"
            />
          </div>
        )}
        {showReplies && (
          <div className={cn("grid min-w-0", !showCalls && "@3xl/activity:col-span-2")}>
            <ServiceActivity
              activity={activity.replies}
              channel="messages"
              title={t("replies")}
              headingId="overview-replies-heading"
              headingLevel="h3"
            />
          </div>
        )}
        {showCalls && (
          <>
            <OutcomesCard activity={activity} />
            <HoursCard hours={activity.hours} />
          </>
        )}
      </div>
    </section>
  );
}

// Même tête que la carte « Activité » : titre, puis la période.
function CardHeading({ id, title, period }: { id: string; title: string; period: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h3 id={id} className="text-sm font-semibold text-foreground">
        {title}
      </h3>
      <p className="text-sm text-muted-foreground">{period}</p>
    </div>
  );
}

// Une jauge par résultat, la plus remplie en premier, avec son nombre :
// la même jauge que le quota (quota-meter.tsx).
function OutcomesCard({ activity }: { activity: OverviewActivity }) {
  const t = useTranslations("Dashboard.overview.activity");
  const tOutcome = useTranslations("Dashboard.calls.outcomes");
  const max = Math.max(...activity.outcomes.map((row) => row.count));

  return (
    <Card size="sm" className="min-w-0">
      <CardContent>
        <section aria-labelledby="overview-outcomes-heading" className="space-y-3">
          <CardHeading id="overview-outcomes-heading" title={t("outcomes.title")} period={t("period")} />
          {activity.answeredCount === 0 ? (
            <p className="text-sm text-muted-foreground">{t("outcomes.empty")}</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {activity.outcomes.map(({ outcome, count }) => (
                <li key={outcome} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-foreground">{tOutcome(outcome)}</span>
                    <span className="font-mono tabular-nums text-foreground">{count}</span>
                  </div>
                  <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{ width: `${max === 0 ? 0 : (count / max) * 100}%` }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
    </Card>
  );
}

// Heures des appels : la courbe de la carte « Activité », de 0 h à 23 h.
function HoursCard({ hours }: { hours: number[] }) {
  const t = useTranslations("Dashboard.overview.activity");
  const total = hours.reduce((sum, count) => sum + count, 0);
  const peak = hours.indexOf(Math.max(...hours));
  const data = hours.map((count, hour) => ({ hour, count, label: t("hours.hourLabel", { hour }) }));
  const chartConfig = { count: { label: t("hours.series"), color: "var(--chart-1)" } } satisfies ChartConfig;

  return (
    <Card size="sm" className="min-w-0">
      <CardContent>
        <section aria-labelledby="overview-hours-heading" className="space-y-2">
          <CardHeading id="overview-hours-heading" title={t("hours.title")} period={t("period")} />
          {total === 0 ? (
            <p className="text-sm text-muted-foreground">{t("hours.empty")}</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{t("hours.peak", { from: peak, to: (peak + 1) % 24 })}</p>
              <ChartContainer config={chartConfig} className="aspect-auto h-32 w-full" aria-hidden="true">
                <AreaChart accessibilityLayer={false} data={data} margin={{ top: 4, right: 20, bottom: 0, left: 20 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} interval={5} className="text-xs" />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
                  {/* Courbe et surface pleine très claire, comme l'activité
                      d'une solution : pas de dégradé (DESIGN.md). */}
                  <Area
                    dataKey="count"
                    type="monotone"
                    stroke="var(--color-count)"
                    strokeWidth={2}
                    fill="var(--color-count)"
                    fillOpacity={0.12}
                    dot={false}
                    activeDot={{ r: 3 }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ChartContainer>
              <ul className="sr-only">
                {data
                  .filter((row) => row.count > 0)
                  .map((row) => (
                    <li key={row.hour}>{t("hours.hourRow", { hour: row.hour, count: row.count })}</li>
                  ))}
              </ul>
            </>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
