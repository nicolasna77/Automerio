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

// Le formulaire d'invitation vit dans la fenêtre « Réglages de
// l'organisation », onglet Membres (PR #241). Tant que cette PR n'est pas
// fusionnée, il est encore dans la page : on ouvre la fenêtre seulement si
// le bouton « Réglages » existe.
async function openInviteForm(page: Page) {
  await page.goto("/dashboard/organization");
  const settings = page.getByRole("button", { name: "Réglages", exact: true });
  if (await settings.isVisible()) {
    await settings.click();
    await page.getByRole("dialog").getByRole("tab", { name: /Membres/ }).click();
  }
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
