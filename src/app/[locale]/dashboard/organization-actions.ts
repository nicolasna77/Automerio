"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { actionError, runAction } from "@/lib/run-action";
import { hasOrganizationRole, isOrganizationManager } from "@/lib/organization-roles";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  checkLogoBytes,
  deleteStoredLogos,
  isLogoStorageConfigured,
  storeOrganizationLogo,
} from "@/lib/organization-logo";

const BLOCKING_STATUSES = ["PENDING_PAYMENT", "CONFIGURING", "ACTIVE"] as const;


export async function deleteOrganizationAction(organizationId: string) {
  return runAction(async () => {
    const session = await requireUser();

    const [membership, organizationCount] = await Promise.all([
      db.member.findFirst({ where: { organizationId, userId: session.user.id } }),
      db.member.count({ where: { userId: session.user.id } }),
    ]);

    if (!membership) throw actionError("noOrganizationAccess");
    // Vérifié avant toute écriture : un simple membre ne doit rien pouvoir
    // effacer, pas même l'historique des solutions résiliées.
    if (!hasOrganizationRole(membership.role, "owner")) throw actionError("organizationDeleteOwnerOnly");
    if (organizationCount <= 1) throw actionError("keepOneOrganization");

    // ClientService.organization est en onDelete: Restrict : les solutions
    // résiliées doivent partir avec l'organisation. Tout se fait dans une
    // seule transaction (relecture des solutions en cours comprise), pour
    // qu'un échec n'efface jamais l'historique d'une organisation qui reste.
    // Les membres et invitations suivent par cascade ; une session dont
    // l'organisation active disparaît retombe sur la première organisation
    // restante (getActiveOrganizationContext).
    const { logo } = await db.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { logo: true },
    });
    await db.$transaction(async (tx) => {
      const blockingCount = await tx.clientService.count({
        where: { organizationId, status: { in: [...BLOCKING_STATUSES] } },
      });
      if (blockingCount > 0) throw actionError("organizationHasServices");

      await tx.clientService.deleteMany({ where: { organizationId, status: "CANCELED" } });
      await tx.session.updateMany({
        where: { activeOrganizationId: organizationId },
        data: { activeOrganizationId: null },
      });
      await tx.organization.delete({ where: { id: organizationId } });
    });
    await deleteStoredLogos([logo]);

    revalidatePath("/dashboard", "layout");
  });
}

// Responsable de l'organisation (owner ou admin), vérifié dans chaque action :
// une Server Action n'hérite d'aucun contrôle de la page.
async function requireOrganizationManager(organizationId: string) {
  const session = await requireUser();
  const membership = await db.member.findFirst({
    where: { organizationId, userId: session.user.id },
    select: { role: true },
  });
  if (!membership) throw actionError("noOrganizationAccess");
  if (!isOrganizationManager(membership.role)) throw actionError("organizationLogoManagersOnly");
  return session;
}

// Avatar de l'organisation : l'image arrive déjà carrée et réduite par le
// navigateur ; le serveur revérifie format et taille, la stocke sur Vercel
// Blob, puis efface l'ancienne.
export async function setOrganizationLogoAction(organizationId: string, formData: FormData) {
  return runAction(async () => {
    const session = await requireOrganizationManager(organizationId);
    if (!(await checkRateLimit("organization-logo", session.user.id, "1 h", 30))) {
      throw actionError("tooManyTries");
    }
    if (!isLogoStorageConfigured()) throw actionError("organizationLogoUnavailable");

    const file = formData.get("logo");
    if (!(file instanceof File)) throw actionError("organizationLogoInvalid");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkLogoBytes(bytes);
    if (!check.ok) {
      throw actionError(check.reason === "tooLarge" ? "organizationLogoTooLarge" : "organizationLogoInvalid");
    }

    const previous = await db.organization.findUnique({ where: { id: organizationId }, select: { logo: true } });
    const url = await storeOrganizationLogo(organizationId, bytes, check.type);
    await db.organization.update({ where: { id: organizationId }, data: { logo: url } });
    await deleteStoredLogos([previous?.logo]);

    revalidatePath("/dashboard", "layout");
    return { logo: url };
  });
}

export async function removeOrganizationLogoAction(organizationId: string) {
  return runAction(async () => {
    await requireOrganizationManager(organizationId);
    const previous = await db.organization.findUnique({ where: { id: organizationId }, select: { logo: true } });
    await db.organization.update({ where: { id: organizationId }, data: { logo: null } });
    await deleteStoredLogos([previous?.logo]);

    revalidatePath("/dashboard", "layout");
  });
}
