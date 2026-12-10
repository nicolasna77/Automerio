import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock("@/lib/db", () => ({ db: { member: { findMany: mocks.findMany } } }));

import { notifyEach, organizationManagers, organizationMembers } from "./organization-recipients";

const user = (email: string) => ({ email, name: email, notificationPreferences: null });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findMany.mockResolvedValue([
    { role: "owner", user: user("owner@a.fr") },
    { role: "admin", user: user("admin@a.fr") },
    { role: "member", user: user("member@a.fr") },
    { role: "member,admin", user: user("both@a.fr") },
  ]);
});

describe("destinataires d'une organisation", () => {
  it("cherche les membres de l'organisation demandée", async () => {
    await organizationMembers("org_1");
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId: "org_1" } }));
  });

  it("tous les membres pour la mise en service", async () => {
    const emails = (await organizationMembers("org_1")).map((r) => r.email);
    expect(emails).toEqual(["owner@a.fr", "admin@a.fr", "member@a.fr", "both@a.fr"]);
  });

  it("seulement les responsables pour la facturation, rôles cumulés compris", async () => {
    const emails = (await organizationManagers("org_1")).map((r) => r.email);
    expect(emails).toEqual(["owner@a.fr", "admin@a.fr", "both@a.fr"]);
  });
});

describe("notifyEach", () => {
  it("un envoi en échec n'empêche pas les autres", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const send = vi.fn().mockRejectedValueOnce(new Error("Resend")).mockResolvedValue(undefined);

    await notifyEach([user("a@a.fr"), user("b@a.fr")], send);

    expect(send).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});
