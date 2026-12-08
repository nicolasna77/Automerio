import { expect, test, type Page } from "@playwright/test";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { CLIENT, CLIENT_STATE } from "./roles";

test.use({ storageState: CLIENT_STATE });

// Réglages « Langue » et « SMS à vos clients » : choisis, enregistrés, relus
// après rechargement et lus par le serveur dans la configuration.

async function serviceOf(slug: string) {
  return db.clientService.findFirstOrThrow({
    where: { service: { slug }, organization: { members: { some: { user: { email: CLIENT.email } } } } },
    select: { id: true, configuration: true },
  });
}

const restore: { id: string; configuration: Prisma.JsonValue }[] = [];

test.afterEach(async () => {
  for (const { id, configuration } of restore.splice(0)) {
    await db.clientService.update({ where: { id }, data: { configuration: (configuration ?? {}) as Prisma.InputJsonValue } });
  }
});

// Les réglages sont rangés par onglets : ouvre celui qui contient le champ,
// repéré par son libellé (`<clé>-label`), puis la liste du même bloc.
async function openTabWith(page: Page, key: string) {
  const label = page.locator(`label[id="${key}-label"]`);
  const tabs = page.getByRole("tab");
  // count() n'attend pas : la liste d'onglets doit d'abord être affichée.
  await expect(tabs.first()).toBeVisible();
  const count = await tabs.count();
  for (let i = 0; i < count; i++) {
    await tabs.nth(i).click();
    const shown = await label
      .waitFor({ state: "visible", timeout: 1_000 })
      .then(() => true)
      .catch(() => false);
    if (shown) return page.locator(`div:has(> div > label[id="${key}-label"])`).getByRole("combobox");
  }
  throw new Error(`Aucun onglet ne contient le réglage « ${key} »`);
}

async function chooseAndSave(page: Page, key: string, option: string) {
  const field = await openTabWith(page, key);
  await field.click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(field).toContainText(option);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Modifications enregistrées.")).toBeVisible();
}

test("la langue de l'appelant se règle et se relit", async ({ page }) => {
  const service = await serviceOf("standard-telephonique-ia");
  restore.push(service);

  await page.goto(`/dashboard/services/${service.id}/configuration`);
  await chooseAndSave(page, "callerLanguage", "Langue de l'appelant");

  await page.reload();
  await expect(await openTabWith(page, "callerLanguage")).toContainText("Langue de l'appelant");
  const saved = await db.clientService.findUniqueOrThrow({ where: { id: service.id }, select: { configuration: true } });
  expect(saved.configuration).toMatchObject({ callerLanguage: "auto" });
});

test("les SMS aux clients se coupent et se relisent", async ({ page }) => {
  const service = await serviceOf("prise-rdv-telephone");
  restore.push(service);

  await page.goto(`/dashboard/services/${service.id}/configuration`);
  await chooseAndSave(page, "customerSms", "Désactivés");

  await page.reload();
  await expect(await openTabWith(page, "customerSms")).toContainText("Désactivés");
  const saved = await db.clientService.findUniqueOrThrow({ where: { id: service.id }, select: { configuration: true } });
  expect(saved.configuration).toMatchObject({ customerSms: "off" });
});
