import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function OverviewStatsSkeleton() {
  const t = useTranslations("Dashboard.overview.stats");
  return (
    // Même grille que StatCards : un titre, puis une carte par chiffre.
    <div role="status" aria-label={t("loading")} className="@container/stats space-y-3">
      <Skeleton className="h-5 w-24" />
      <div className="grid grid-cols-2 gap-3 @3xl/stats:grid-cols-3 [&>*:last-child]:col-span-2 @3xl/stats:[&>*:last-child]:col-span-1">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} size="sm">
            <CardContent>
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="mt-2 h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function OverviewServicesSkeleton() {
  const t = useTranslations("Dashboard.loading");
  return (
    <div role="status" aria-label={t("services")} className="space-y-3">
      <Skeleton className="h-5 w-32" />
      <Card className="gap-0 py-0">
        <Skeleton className="h-10 w-full rounded-none" />
        <div className="divide-y divide-border">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-5 py-4">
              <Skeleton className="size-6 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-64 max-w-full" />
                <Skeleton className="h-4 w-48 max-w-full" />
              </div>
              <Skeleton className="hidden h-5 w-24 md:block" />
              <Skeleton className="hidden h-5 w-28 md:block" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function SpendChartSkeleton() {
  const t = useTranslations("Dashboard.overview.spend");
  return (
    <Card role="status" aria-label={t("loading")}>
      <CardHeader>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="mt-1 h-4 w-32" />
          </div>
          <Skeleton className="h-7 w-20" />
        </div>
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[240px] w-full" />
      </CardContent>
    </Card>
  );
}

export function OverviewActivitySkeleton() {
  const t = useTranslations("Dashboard.overview.activity");
  return (
    <div role="status" aria-label={t("loading")} className="space-y-3">
      <Skeleton className="h-5 w-56" />
      <Card size="sm">
        <CardContent>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-8 w-20" />
          <Skeleton className="mt-3 h-44 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
