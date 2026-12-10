import { useId, type CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type Stat = {
  icon: LucideIcon;
  label: string;
  /** La donnée elle-même, en DM Mono (DESIGN.md, Typographie). */
  value: string;
  /** false pour une valeur écrite en toutes lettres (une date), en texte courant. */
  mono?: boolean;
  /** Unité en texte courant après la donnée : « € TTC/mois ». */
  unit?: string;
  note?: string | null;
};

// Bandeau de chiffres clés d'une page du tableau de bord : trois à quatre
// valeurs séparées par des filets, dans une seule carte.
export function StatStrip({ title, stats }: { title?: string; stats: Stat[] }) {
  return (
    <Card>
      {title && (
        <CardHeader>
          <CardTitle as="h2" className="text-base">
            {title}
          </CardTitle>
        </CardHeader>
      )}
      {/* Mise en page selon la largeur de la carte, pas de l'écran (la barre
          latérale en prend une part) : une colonne, puis deux, puis le
          bandeau. Sous-grille : un libellé sur deux lignes n'abaisse pas sa
          valeur, les chiffres d'une même rangée restent alignés. */}
      <CardContent className="@container">
        <dl className="grid grid-cols-1 divide-y divide-border @sm:grid-cols-2 @sm:gap-x-6 @sm:divide-y-0 @2xl:grid-flow-col @2xl:auto-cols-fr @2xl:grid-cols-none @2xl:grid-rows-[auto_auto] @2xl:gap-x-0 @2xl:divide-x">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="py-3 first:pt-0 last:pb-0 @sm:row-span-2 @sm:grid @sm:grid-rows-subgrid @sm:py-0 @sm:pb-5 @sm:[&:nth-last-child(-n+2)]:pb-0 @2xl:px-5 @2xl:pb-0 @2xl:first:pl-0 @2xl:last:pr-0"
            >
              <dt className="flex items-start gap-1.5 text-sm text-muted-foreground">
                <stat.icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {stat.label}
              </dt>
              <StatValue stat={stat} />
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

// Chiffres clés en cartes séparées (vue d'ensemble) : une carte par valeur,
// sous un titre de section. Deux colonnes tant que la section est étroite,
// puis une seule rangée dès qu'elle a la place (requête de conteneur, pas la
// largeur de l'écran). Chaque carte occupe deux rangées en sous-grille : les
// chiffres restent alignés même quand un libellé passe sur deux lignes.
export function StatCards({ title, stats }: { title: string; stats: Stat[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="@container/stats space-y-3">
      <h2 id={headingId} className="text-base font-semibold text-foreground">
        {title}
      </h2>
      <dl
        style={{ "--stat-count": stats.length } as CSSProperties}
        className="grid grid-cols-2 gap-3 @3xl/stats:grid-cols-[repeat(var(--stat-count),minmax(0,1fr))] max-@3xl/stats:[&>*:last-child:nth-child(odd)]:col-span-2"
      >
        {stats.map((stat) => (
          <Card
            key={stat.label}
            size="sm"
            className="row-span-2 grid grid-rows-subgrid gap-2 px-(--card-spacing)"
          >
            <dt className="flex items-start gap-1.5 text-sm text-muted-foreground">
              <stat.icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {stat.label}
            </dt>
            <StatValue stat={stat} className="mt-0" />
          </Card>
        ))}
      </dl>
    </section>
  );
}

function StatValue({ stat, className }: { stat: Stat; className?: string }) {
  return (
    <dd className={cn("mt-2", className)}>
      <span
        className={cn(
          "text-2xl font-medium tabular-nums text-foreground @2xl:text-3xl",
          stat.mono !== false && "font-mono"
        )}
      >
        {stat.value}
      </span>
      {stat.unit && (
        <span className="ml-1.5 text-sm text-muted-foreground">{stat.unit}</span>
      )}
      {stat.note && (
        <span className="mt-1 block text-xs text-muted-foreground">{stat.note}</span>
      )}
    </dd>
  );
}
