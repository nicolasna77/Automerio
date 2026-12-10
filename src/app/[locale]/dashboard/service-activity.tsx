"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { ACTIVITY_RANGES, type ActivityRange, type ServiceActivity as Activity } from "@/lib/service-activity";

const TIME_ZONE = "Europe/Paris";

// Carte « Activité » sous l'en-tête d'une solution, à côté du quota : onglets 1 jour / 7 jours / 30 jours, le total de la période, puis
// une courbe (heure par heure sur un jour, jour par jour sinon).
// Le graphique est doublé d'un tableau pour les lecteurs d'écran.
// Reprise telle quelle dans la vue d'ensemble, pour toute l'organisation :
// `title` et `headingId` y distinguent les cartes appels et réponses.
export function ServiceActivity({
  activity,
  channel,
  title,
  headingId = "service-activity-title",
  headingLevel = "h2",
}: {
  activity: Activity;
  channel: "calls" | "messages";
  title?: string;
  headingId?: string;
  // h3 sous le titre « Activité » de la vue d'ensemble.
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;
  const t = useTranslations("Dashboard.service.activitySummary");
  const format = useFormatter();
  const [range, setRange] = useState<ActivityRange>("week");
  const heading = title ?? t("title");

  const slotLabel = (start: number, current: ActivityRange) =>
    current === "day"
      ? format.dateTime(new Date(start), { hour: "numeric", timeZone: TIME_ZONE })
      : current === "week"
        ? format.dateTime(new Date(start), { weekday: "short", day: "numeric", timeZone: TIME_ZONE })
        : format.dateTime(new Date(start), { day: "numeric", month: "short", timeZone: TIME_ZONE });
  const countLabel = (count: number) =>
    channel === "calls" ? t("callsCount", { count }) : t("messagesCount", { count });
  const chartConfig = {
    count: { label: channel === "calls" ? t("calls") : t("messages"), color: "var(--chart-1)" },
  } satisfies ChartConfig;

  return (
    <Card size="sm" className="min-w-0">
      <CardContent>
        <section aria-labelledby={headingId}>
          <Tabs value={range} onValueChange={(value) => setRange(value as ActivityRange)}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <Heading id={headingId} className="text-base font-semibold text-foreground">
                {heading}
              </Heading>
              <TabsList aria-label={t("tabsLabel")}>
                {ACTIVITY_RANGES.map((value) => (
                  <TabsTab key={value} value={value}>
                    {t(`range.${value}`)}
                  </TabsTab>
                ))}
              </TabsList>
            </div>

            {ACTIVITY_RANGES.map((value) => {
              const buckets = activity[value];
              const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
              const data = buckets.map((bucket) => ({ ...bucket, label: slotLabel(bucket.start, value) }));
              const interval = value === "week" ? 0 : value === "day" ? 5 : 6;
              return (
                <TabsPanel key={value} value={value} className="mt-2">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-2xl font-medium tabular-nums text-foreground">
                      {format.number(total)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {channel === "calls" ? t("callsUnit", { count: total }) : t("messagesUnit", { count: total })}{" "}
                      {t(`period.${value}`)}
                    </span>
                  </p>
                  {/* D'un bord à l'autre de la carte : la courbe touche ses côtés. */}
                  <ChartContainer
                    config={chartConfig}
                    className="-mx-(--card-spacing) mt-2 aspect-auto h-24 w-auto"
                    aria-hidden="true"
                  >
                    <AreaChart accessibilityLayer={false} data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        tickMargin={6}
                        interval={interval}
                        tick={makeEdgeTick(
                          data.map((slot) => slot.label),
                          interval,
                        )}
                      />
                      <ChartTooltip
                        cursor={false}
                        content={<ChartTooltipContent hideIndicator formatter={(count) => countLabel(Number(count))} />}
                      />
                      {/* Courbe et surface pleine très claire : pas de dégradé
                          (DESIGN.md). */}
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
                  <table className="sr-only">
                    <caption>
                      {heading} {t(`period.${value}`)}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">{t("slotColumn")}</th>
                        <th scope="col">{chartConfig.count.label}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data
                        .filter((slot) => slot.count > 0)
                        .map((slot) => (
                          <tr key={slot.start}>
                            <th scope="row">{slot.label}</th>
                            <td>{slot.count}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </TabsPanel>
              );
            })}
          </Tabs>
        </section>
      </CardContent>
    </Card>
  );
}

// Libellés de l'axe : près d'un bord, un libellé s'aligne dessus (avec la
// marge de la carte) au lieu d'être coupé à moitié ; un voisin qu'il
// recouvrirait est masqué, le détail reste dans l'infobulle. Largeur du texte
// estimée (12 px).
const EDGE = 16;
const GAP = 8;
const CHAR_WIDTH = 6.5;
type TickProps = { x?: number | string; y?: number | string; width?: number | string; payload?: { value?: unknown; index?: number } };

function makeEdgeTick(labels: string[], interval: number) {
  const shown = labels.map((_, index) => index).filter((index) => index % (interval + 1) === 0);
  const box = (index: number, axisWidth: number) => {
    const x = labels.length > 1 ? (index / (labels.length - 1)) * axisWidth : axisWidth / 2;
    const width = labels[index].length * CHAR_WIDTH;
    if (x < width / 2 + EDGE) return { anchor: "start" as const, x: Math.max(x, EDGE), from: Math.max(x, EDGE), to: Math.max(x, EDGE) + width };
    if (x > axisWidth - width / 2 - EDGE) {
      const end = Math.min(x, axisWidth - EDGE);
      return { anchor: "end" as const, x: end, from: end - width, to: end };
    }
    return { anchor: "middle" as const, x, from: x - width / 2, to: x + width / 2 };
  };
  return function EdgeTick({ y, width, payload }: TickProps) {
    const index = payload?.index ?? 0;
    const axisWidth = Number(width ?? 0);
    if (!axisWidth || !labels[index]) return null;
    const own = box(index, axisWidth);
    const first = shown[0];
    const last = shown[shown.length - 1];
    if (index !== first && index !== last) {
      const overlaps = [first, last].some((edge) => {
        const other = box(edge, axisWidth);
        return other.anchor !== "middle" && own.from < other.to + GAP && own.to > other.from - GAP;
      });
      if (overlaps) return null;
    }
    return (
      <text x={own.x} y={Number(y ?? 0)} dy="0.71em" textAnchor={own.anchor} className="fill-muted-foreground text-xs">
        {labels[index]}
      </text>
    );
  };
}
