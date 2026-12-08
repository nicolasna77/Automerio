import { expect, test } from "@playwright/test";
import { db } from "@/lib/db";
import { CLIENT, CLIENT_STATE } from "./roles";

test.use({ storageState: CLIENT_STATE });

// Webhook sortant (onglet « Intégrations » des réglages) : adresse refusée,
// enregistrée avec son secret, puis retirée.

async function telephonyService() {
  return db.clientService.findFirstOrThrow({
    where: {
      service: { slug: "standard-telephonique-ia" },
      organization: { members: { some: { user: { email: CLIENT.email } } } },
    },
    select: { id: true, webhookUrl: true, webhookSecret: true },
  });
}

let restore: { id: string; webhookUrl: string | null; webhookSecret: string | null } | null = null;

test.afterEach(async () => {
  if (!restore) return;
  const { id, ...data } = restore;
  await db.clientService.update({ where: { id }, data });
  restore = null;
});

test("le responsable règle puis retire l'envoi vers ses outils", async ({ page }) => {
  const service = await telephonyService();
  restore = service;
  await db.clientService.update({ where: { id: service.id }, data: { webhookUrl: null, webhookSecret: null } });

  await page.goto(`/dashboard/services/${service.id}/configuration`);
  await page.getByRole("tab", { name: "Intégrations" }).click();

  const url = page.getByLabel("Adresse de réception");
  const save = page.getByRole("button", { name: "Enregistrer", exact: true });

  await url.fill("http://example.com/automerio");
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "L'adresse doit commencer par https://." })).toBeVisible();
  await expect(url).toHaveAttribute("aria-invalid", "true");

  await url.fill("https://127.0.0.1/automerio");
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "réseau privé" })).toBeVisible();

  await url.fill("https://example.com/automerio");
  await save.click();
  await expect(page.getByText("Adresse enregistrée.")).toBeVisible();
  await expect(page.getByText("Secret de signature")).toBeVisible();
  await expect(page.getByRole("button", { name: "Envoyer un test" })).toBeVisible();

  const saved = await db.clientService.findUniqueOrThrow({ where: { id: service.id }, select: { webhookUrl: true } });
  expect(saved.webhookUrl).toBe("https://example.com/automerio");

  await page.getByRole("button", { name: "Retirer", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Retirer l'envoi" }).click();
  await expect(page.getByText("Envoi vers vos outils retiré.")).toBeVisible();
  await expect(page.getByText("Secret de signature")).toHaveCount(0);

  const removed = await db.clientService.findUniqueOrThrow({ where: { id: service.id }, select: { webhookUrl: true } });
  expect(removed.webhookUrl).toBeNull();
});
