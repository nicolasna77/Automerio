import { expect, test, type Page } from "@playwright/test";
import { db } from "@/lib/db";
import { CLIENT, CLIENT_STATE } from "./roles";

test.use({ storageState: CLIENT_STATE });

// Invitations d'organisation : envoi, invitation en attente, refus d'un
// membre déjà présent. L'e-mail ne part pas en CI (pas de clé Resend).

const invited = `invite-${Date.now()}@example.com`;

test.afterEach(async () => {
  await db.invitation.deleteMany({ where: { email: invited } });
});

// Le formulaire d'invitation vit dans les réglages de l'organisation
// affichée : menu « ⋮ » de sa ligne sur la page Organisations, « Modifier »,
// onglet Membres.
async function openInviteForm(page: Page) {
  await page.goto("/dashboard/organization");
  const activeRow = page
    .getByRole("list", { name: "Vos organisations" })
    .getByRole("listitem")
    .filter({ hasText: "Affichée" });
  await activeRow.getByRole("button", { name: /^Actions pour / }).click();
  await page.getByRole("menuitem", { name: "Modifier" }).click();
  await page.getByRole("dialog").getByRole("tab", { name: /Membres/ }).click();
}

test("le responsable invite un collègue, l'invitation reste en attente", async ({ page }) => {
  await openInviteForm(page);

  await page.getByLabel("Adresse e-mail").fill(invited);
  await page.getByRole("button", { name: "Inviter", exact: true }).click();
  await expect(page.getByText(`Invitation envoyée à ${invited}.`)).toBeVisible();

  await page.reload();
  await expect(page.getByText(invited)).toBeVisible();

  const invitation = await db.invitation.findFirstOrThrow({ where: { email: invited }, select: { status: true } });
  expect(invitation.status).toBe("pending");
});

test("inviter une personne déjà membre est refusé", async ({ page }) => {
  await openInviteForm(page);

  await page.getByLabel("Adresse e-mail").fill(CLIENT.email);
  await page.getByRole("button", { name: "Inviter", exact: true }).click();
  await expect(page.getByText("Cette personne fait déjà partie de l'organisation.")).toBeVisible();
  expect(await db.invitation.count({ where: { email: CLIENT.email, status: "pending" } })).toBe(0);
});
