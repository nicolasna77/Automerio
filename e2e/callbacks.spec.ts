import { expect, test } from "@playwright/test";
import { db } from "@/lib/db";
import { CLIENT, CLIENT_STATE } from "./roles";

test.use({ storageState: CLIENT_STATE });

const createdIds: string[] = [];

test.afterEach(async () => {
  await db.usageEvent.deleteMany({ where: { id: { in: createdIds.splice(0) } } });
});

test("un appel à rappeler se signale sur la ligne de sa solution, puis se marque traité", async ({ page }) => {
  const service = await db.clientService.findFirstOrThrow({
    where: {
      service: { slug: "standard-telephonique-ia" },
      organization: { members: { some: { user: { email: CLIENT.email } } } },
    },
    select: { id: true, name: true },
  });
  const reason = `Devis salle de bain ${Date.now()}`;
  const call = await db.usageEvent.create({
    data: {
      clientServiceId: service.id,
      type: "call",
      status: "completed",
      occurredAt: new Date(),
      durationSec: 75,
      externalId: `e2e-rappel-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      metadata: { fromNumber: "+33698765432", outcome: "message_taken" },
      callSummary: {
        create: {
          reason,
          summary: "M. Martin souhaite un devis pour refaire sa salle de bain.",
          followUp: "Rappeler M. Martin pour fixer une visite",
          callerName: "M. Martin",
          transcript: [],
        },
      },
    },
  });
  createdIds.push(call.id);

  // Vue d'ensemble : plus de carte « Appels à rappeler », une pastille sur la
  // ligne de la solution dans « Vos solutions ».
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Appels à rappeler" })).toHaveCount(0);
  const solutions = page.getByRole("region", { name: "Vos solutions" });
  const row = solutions.getByRole("listitem").filter({ has: page.getByRole("link", { name: service.name }) });
  const link = row.getByRole("link", { name: service.name });
  await expect(row).toContainText(/\d+ appels? à rappeler/);
  await expect(page.getByRole("link", { name: /Vue d'ensemble/ })).toContainText("appels à rappeler");

  // La ligne ouvre la solution, dont la liste s'ouvre sur « À traiter ».
  await link.click();
  await expect(page.getByRole("button", { name: /À traiter/ })).toHaveAttribute("aria-pressed", "true");
  const callRow = page.getByRole("button", { name: new RegExp(`^${reason}`) });
  await callRow.click();
  const detail = page.locator(`[id="${await callRow.getAttribute("aria-controls")}"]`);
  await detail.getByRole("button", { name: "Marquer comme traité" }).click();

  await expect
    .poll(async () => (await db.usageEvent.findUniqueOrThrow({ where: { id: call.id }, select: { handledAt: true } })).handledAt)
    .not.toBeNull();
});
