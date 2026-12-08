import { db } from "@/lib/db";
import { isOrganizationManager } from "@/lib/organization-roles";

// Qui reçoit les e-mails d'une solution : on écrit à l'organisation, jamais à
// la seule personne qui a activé la solution (elle a pu partir ou changer de
// rôle). Les préférences de notification restent vérifiées à l'envoi.
export type OrganizationRecipient = {
  email: string;
  name: string;
  notificationPreferences: unknown;
};

async function membersWithRole(organizationId: string) {
  return db.member.findMany({
    where: { organizationId },
    select: {
      role: true,
      user: { select: { email: true, name: true, notificationPreferences: true } },
    },
  });
}

/** Tous les membres : mise en service, note de l'équipe. */
export async function organizationMembers(organizationId: string): Promise<OrganizationRecipient[]> {
  return (await membersWithRole(organizationId)).map(({ user }) => user);
}

/** Responsables (propriétaire, administrateur) : facturation, paiement refusé, résiliation. */
export async function organizationManagers(organizationId: string): Promise<OrganizationRecipient[]> {
  return (await membersWithRole(organizationId))
    .filter(({ role }) => isOrganizationManager(role))
    .map(({ user }) => user);
}

/** Envoie à chacun ; l'échec d'un envoi n'empêche pas les autres. */
export async function notifyEach(
  recipients: OrganizationRecipient[],
  send: (recipient: OrganizationRecipient) => Promise<unknown>
): Promise<void> {
  const results = await Promise.allSettled(recipients.map(send));
  for (const result of results) {
    if (result.status === "rejected") console.error("[e-mail] envoi impossible :", result.reason);
  }
}
