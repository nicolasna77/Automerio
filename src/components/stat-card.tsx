import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  children,
}: {
  label: string;
  value: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription className="mb-1">{label}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
        {children}
      </CardHeader>
    </Card>
  );
}
