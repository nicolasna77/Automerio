import { db } from "@/lib/db";
import { formatDate } from "@/lib/catalog";
import { isOrganizationManager } from "@/lib/organization-roles";

// L'équipe d'une organisation telle que l'affichent la page Organisation et
// la fenêtre « Réglages de l'organisation » : membres, invitations en
// attente, et ce que l'utilisateur connecté a le droit d'y faire.
export type OrganizationTeam = {
  members: { id: string; role: string; name: string; email: string; joinedAt: string; isMe: boolean }[];
  invitations: { id: string; email: string; role: string; expiresAt: string }[];
  myRole: "owner" | "admin" | "member" | null;
  canManage: boolean;
  canTransfer: boolean;
};

export async function getOrganizationTeam(organizationId: string, userId: string): Promise<OrganizationTeam> {
  const [members, invitations] = await Promise.all([
    db.member.findMany({
      where: { organizationId },
      select: { id: true, role: true, createdAt: true, userId: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.invitation.findMany({
      where: { organizationId, status: "pending" },
      select: { id: true, email: true, role: true, expiresAt: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const me = members.find((m) => m.userId === userId);
  const myRoles = me?.role.split(",").map((part) => part.trim()) ?? [];
  const myRole = (["owner", "admin", "member"] as const).find((role) => myRoles.includes(role)) ?? null;

  return {
    members: members.map((m) => ({
      id: m.id,
      role: m.role,
      name: m.user.name,
      email: m.user.email,
      joinedAt: formatDate(m.createdAt),
      isMe: m.userId === userId,
    })),
    invitations: invitations.map((invitation) => ({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role ?? "member",
      expiresAt: formatDate(invitation.expiresAt),
    })),
    myRole,
    canManage: me ? isOrganizationManager(me.role) : false,
    canTransfer: myRole === "owner",
  };
}
