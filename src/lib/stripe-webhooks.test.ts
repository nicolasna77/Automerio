import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
  organizationManagers: vi.fn(),
  sendPaymentFailedEmail: vi.fn(),
  releasePhoneNumber: vi.fn(),
  logServiceEvent: vi.fn(),
  sendServiceCanceledEmail: vi.fn(),
  billFinalOverage: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: { clientService: { findMany: mocks.findMany, update: mocks.update, updateMany: mocks.updateMany } },
}));
vi.mock("@/lib/stripe", () => ({ stripeClient: { subscriptions: { cancel: vi.fn() } } }));
vi.mock("@/lib/twilio", () => ({ releasePhoneNumber: mocks.releasePhoneNumber }));
vi.mock("@/lib/service-events", () => ({ logServiceEvent: mocks.logServiceEvent }));
vi.mock("@/lib/email/notifications", () => ({
  sendPaymentFailedEmail: mocks.sendPaymentFailedEmail,
  sendServiceCanceledEmail: mocks.sendServiceCanceledEmail,
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/organization-recipients", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/organization-recipients")>()),
  organizationManagers: mocks.organizationManagers,
}));
vi.mock("@/lib/overage-billing", () => ({
  billFinalOverage: mocks.billFinalOverage,
  billOverageOnInvoice: vi.fn(),
}));

import type Stripe from "stripe";
import { handleStripeEvent } from "./stripe-webhooks";
import { CLEARED_META_CONNECTION } from "./meta-connection";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.billFinalOverage.mockResolvedValue(undefined);
  mocks.updateMany.mockResolvedValue({ count: 1 });
  mocks.organizationManagers.mockResolvedValue([manager("owner@a.fr"), manager("admin@a.fr")]);
});

const manager = (email: string) => ({ email, name: email, notificationPreferences: null });

describe("résiliation par Stripe", () => {
  it("libère le numéro WhatsApp, la page Facebook et le compte Instagram", async () => {
    mocks.findMany.mockResolvedValue([
      { id: "cs_1", name: "WhatsApp", externalPhoneNumberSid: null, organizationId: "org_1" },
    ]);

    await handleStripeEvent({
      type: "customer.subscription.deleted",
      data: { object: { id: "sub_1" } },
    } as unknown as Stripe.Event);

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["cs_1"] } },
      data: expect.objectContaining({ status: "CANCELED", ...CLEARED_META_CONNECTION }),
    });
    expect(mocks.logServiceEvent).toHaveBeenCalledWith("cs_1", "CANCELED");
  });

  it("prévient les responsables de l'organisation", async () => {
    mocks.findMany.mockResolvedValue([
      { id: "cs_1", name: "WhatsApp", externalPhoneNumberSid: null, organizationId: "org_1" },
    ]);

    await handleStripeEvent({
      type: "customer.subscription.deleted",
      data: { object: { id: "sub_1" } },
    } as unknown as Stripe.Event);

    expect(mocks.organizationManagers).toHaveBeenCalledWith("org_1");
    expect(mocks.sendServiceCanceledEmail).toHaveBeenCalledTimes(2);
    expect(mocks.sendServiceCanceledEmail).toHaveBeenCalledWith(manager("admin@a.fr"), "WhatsApp");
  });
});

describe("paiement refusé", () => {
  it("prévient les responsables, pas seulement la personne qui a activé la solution", async () => {
    mocks.findMany.mockResolvedValue([{ id: "cs_1", name: "Standard", organizationId: "org_1" }]);

    await handleStripeEvent({
      type: "invoice.payment_failed",
      data: { object: { parent: { subscription_details: { subscription: "sub_1" } } } },
    } as unknown as Stripe.Event);

    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "cs_1" },
      data: { paymentFailedAt: expect.any(Date) },
    });
    expect(mocks.organizationManagers).toHaveBeenCalledWith("org_1");
    expect(mocks.sendPaymentFailedEmail).toHaveBeenCalledTimes(2);
    expect(mocks.sendPaymentFailedEmail).toHaveBeenCalledWith(manager("owner@a.fr"), "Standard");
  });
});
