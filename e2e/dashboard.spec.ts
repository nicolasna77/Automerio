import { expect, test } from "@playwright/test";
import { CLIENT, CLIENT_STATE, ANONYMOUS, isolatedClientIp } from "./roles";

test.use({ storageState: CLIENT_STATE });

test("le panneau de notifications s'ouvre", async ({ page }) => {
  await page.goto("/dashboard");

  await page.getByRole("button", { name: /^Notifications/ }).click();

  const panel = page.getByRole("menu");
  await expect(panel).toBeVisible();
  await expect(panel.getByText("Notifications")).toBeVisible();
});

test("le client suit le quota de ses abonnements en cours", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Facturation", exact: true }).click();
  await page.waitForURL("**/dashboard/subscriptions");

  await expect(page.getByRole("heading", { name: "Facturation", level: 1 })).toBeVisible();
  const billingTabs = page.getByRole("navigation", { name: "Facturation" });
  await expect(billingTabs.getByRole("link", { name: "Abonnements" })).toHaveAttribute("aria-current", "page");
  await expect(billingTabs.getByRole("link", { name: "Factures" })).toHaveAttribute("href", /\/dashboard\/payments$/);

  const running = page.getByRole("region", { name: "En cours" });
  await expect(running.getByRole("link", { name: "Standard téléphonique automatisé" })).toBeVisible();

  const jauges = running.locator('[role="progressbar"][aria-valuemax="150"]');
  await expect(jauges).toHaveCount(2);
  await expect(jauges.first()).toHaveAttribute("aria-valuetext", /min$/);
  await expect(running.getByText("Quota consommé").first()).toBeVisible();

  await expect(page.getByRole("button", { name: "Se désabonner" }).first()).toBeVisible();

  await running.getByRole("link", { name: "Standard téléphonique automatisé" }).click();
  await page.waitForURL(/\/dashboard\/services\/[^/]+$/);
  // Le quota est dans le sous-titre de la page ; le tarif est dans les réglages.
  await expect(page.getByText("Quota de la période", { exact: true })).toBeVisible();
  await expect(page.locator('[role="progressbar"][aria-valuemax="150"]')).toBeVisible();
  await expect(page.getByText("Plafond d'usage")).toHaveCount(0);
});

test.describe("depuis un visiteur", () => {
  test.use({ storageState: ANONYMOUS });

  test("un client se connecte et atterrit sur son tableau de bord", async ({ page }) => {
    await page.setExtraHTTPHeaders(isolatedClientIp());
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(CLIENT.email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(CLIENT.password);
    await page.getByRole("button", { name: "Se connecter" }).click();

    await page.waitForURL("**/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test("« Ajouter une solution » ouvre le catalogue dans une fenêtre", async ({ page }) => {
  await page.goto("/dashboard/services");
  await expect(page.getByRole("navigation", { name: "Solutions" })).toHaveCount(0);

  const add = page.getByRole("button", { name: "Ajouter une solution" });
  await add.click();
  const dialog = page.getByRole("dialog", { name: "Ajouter une solution" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Activer/ }).first()).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(add).toBeFocused();
});
