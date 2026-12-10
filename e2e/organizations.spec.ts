import { expect, test } from "@playwright/test";
import { db } from "@/lib/db";
import { CLIENT_STATE } from "./roles";

test.use({ storageState: CLIENT_STATE });

const name = `Boutique e2e ${Date.now()}`;

test.afterEach(async () => {
  // Filet si le test échoue avant la suppression par l'interface.
  await db.organization.deleteMany({ where: { name } });
});

test("la page Organisations liste les organisations, en crée une puis la supprime", async ({ page }) => {
  await page.goto("/dashboard/organization");
  const list = page.getByRole("list", { name: "Vos organisations" });
  await expect(list.getByRole("listitem").filter({ hasText: "Affichée" })).toHaveCount(1);

  await page.getByRole("button", { name: "Créer une organisation" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(name);
  await dialog.getByRole("button", { name: /Créer/ }).click();

  // La nouvelle organisation est dans la liste et devient celle affichée.
  const row = list.getByRole("listitem").filter({ hasText: name });
  await expect(row).toContainText("Affichée");
  await expect(row).toContainText("Propriétaire");

  await row.getByRole("button", { name: `Actions pour ${name}` }).click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(name);
  await confirm.getByRole("button", { name: "Supprimer" }).click();

  await expect(row).toHaveCount(0);
  await expect(list.getByRole("listitem").filter({ hasText: "Affichée" })).toHaveCount(1);
  expect(await db.organization.count({ where: { name } })).toBe(0);
});
