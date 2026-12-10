import { cn } from "@/lib/utils";

// Avatar d'une organisation : son image si elle en a une, sinon son
// initiale sur fond vert. Décoratif : le nom est toujours écrit à côté.
export function OrganizationAvatar({
  name,
  logo,
  className,
}: {
  name: string;
  logo?: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-primary/15 font-semibold text-primary",
        className
      )}
    >
      {logo ? (
        // Image déjà carrée et réduite à 256 px à l'envoi : pas d'optimisation à faire.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="size-full object-cover" />
      ) : (
        name.trim().charAt(0).toUpperCase() || "?"
      )}
    </span>
  );
}
