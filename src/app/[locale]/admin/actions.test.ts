import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  updateMany: vi.fn(),
  findUniqueOrThrow: vi.fn(),
  update: vi.fn(),
  requireAdmin: vi.fn(),
  logServiceEvent: vi.fn(),
  sendServiceActivatedEmail: vi.fn(),
  sendServiceNoteAddedEmail: vi.fn(),
  organizationMembers: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/db", () => ({
  db: {
    clientService: {
      updateMany: mocks.updateMany,
      findUniqueOrThrow: mocks.findUniqueOrThrow,
      update: mocks.update,
    },
  },
}));
vi.mock("@/lib/session", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/service-events", () => ({ logServiceEvent: mocks.logServiceEvent }));
vi.mock("@/lib/email/notifications", () => ({
  sendServiceActivatedEmail: mocks.sendServiceActivatedEmail,
  sendServiceNoteAddedEmail: mocks.sendServiceNoteAddedEmail,
}));
vi.mock("@/lib/organization-recipients", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/organization-recipients")>()),
  organizationMembers: mocks.organizationMembers,
}));

import { markServiceActive, updateServiceNote } from "./actions";

const member = (email: string) => ({ email, name: email, notificationPreferences: null });
const service = { id: "cs_1", name: "Standard", organizationId: "org_1" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue(undefined);
  mocks.findUniqueOrThrow.mockResolvedValue(service);
  mocks.update.mockResolvedValue(service);
  mocks.organizationMembers.mockResolvedValue([member("owner@a.fr"), member("member@a.fr")]);
});

describe("markServiceActive", () => {
  it("ne met en service qu'une solution en configuration", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });

    const result = await markServiceActive("cs_1");

    expect(result).toEqual({ ok: true, data: undefined });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "cs_1", status: "CONFIGURING" },
      data: expect.objectContaining({ status: "ACTIVE" }),
    });
    expect(mocks.logServiceEvent).toHaveBeenCalledWith("cs_1", "ACTIVATED");
  });

  it("refuse une solution non payée ou résiliée, sans événement ni e-mail", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });

    const result = await markServiceActive("cs_1");

    expect(result).toEqual({ ok: false, error: "serviceNotConfiguring" });
    expect(mocks.logServiceEvent).not.toHaveBeenCalled();
    expect(mocks.sendServiceActivatedEmail).not.toHaveBeenCalled();
  });

  it("prévient tous les membres de l'organisation", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });

    await markServiceActive("cs_1");

    expect(mocks.organizationMembers).toHaveBeenCalledWith("org_1");
    expect(mocks.sendServiceActivatedEmail).toHaveBeenCalledTimes(2);
    expect(mocks.sendServiceActivatedEmail).toHaveBeenCalledWith(member("member@a.fr"), "Standard", "cs_1");
  });
});

describe("updateServiceNote", () => {
  it("envoie la note à tous les membres", async () => {
    await updateServiceNote("cs_1", "  Numéro attribué  ");

    expect(mocks.sendServiceNoteAddedEmail).toHaveBeenCalledTimes(2);
    expect(mocks.sendServiceNoteAddedEmail).toHaveBeenCalledWith(
      member("owner@a.fr"),
      "Standard",
      "cs_1",
      "Numéro attribué"
    );
  });

  it("n'envoie rien quand la note est effacée", async () => {
    await updateServiceNote("cs_1", "   ");
    expect(mocks.sendServiceNoteAddedEmail).not.toHaveBeenCalled();
  });
});
