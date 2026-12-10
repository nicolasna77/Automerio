import { useId, type CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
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

// Chiffres clés en cartes séparées (vue d'ensemble, facturation) : une
// carte par valeur, sous un titre de section s'il y en a un. Deux colonnes tant que la section est étroite,
// puis une seule rangée dès qu'elle a la place (requête de conteneur, pas la
// largeur de l'écran). Chaque carte occupe deux rangées en sous-grille : les
// chiffres restent alignés même quand un libellé passe sur deux lignes.
export function StatCards({ title, stats }: { title?: string; stats: Stat[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={title ? headingId : undefined} className="@container/stats space-y-3">
      {title && (
        <h2 id={headingId} className="text-base font-semibold text-foreground">
          {title}
        </h2>
      )}
      <dl
        style={{ "--stat-count": stats.length } as CSSProperties}
        className="grid grid-cols-2 gap-3 @3xl/stats:grid-cols-[repeat(var(--stat-count),minmax(0,1fr))] @max-3xl/stats:[&>*:last-child:nth-child(odd)]:col-span-2"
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
