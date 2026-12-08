import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({
  db: {
    usageEvent: { findMany, count: vi.fn(async () => 0) },
    booking: { findMany: vi.fn(async () => []) },
  },
}));
vi.mock("@/lib/session", () => ({ getSession: vi.fn(async () => ({ user: { id: "u1" } })) }));
vi.mock("@/lib/client-service-access", () => ({ assertCanReadClientService: vi.fn(async () => true) }));
vi.mock("next-intl/server", () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));

import { GET } from "./route";

function call(i: number) {
  return {
    id: `c${i}`,
    occurredAt: new Date(Date.UTC(2026, 11, 1, 10, 0, 0) - i * 60_000),
    durationSec: 60,
    metadata: { fromNumber: "+33612345678" },
    type: "call",
    externalId: null,
    handledAt: null,
    callSummary: null,
  };
}

async function get(query: string) {
  const res = await GET(new Request(`https://automerio.fr/api/client-services/s1/calls?${query}`), {
    params: Promise.resolve({ id: "s1" }),
  });
  return res.json();
}

// Requête de la liste filtrée : celle dont le `where` porte un `AND`.
function listQuery() {
  const args = findMany.mock.calls.map(([query]) => query).find((query) => query.where?.AND);
  return { AND: args.where.AND, take: args.take };
}

beforeEach(() => {
  findMany.mockReset();
  findMany.mockResolvedValue([]);
});

describe("GET /calls : recherche", () => {
  it("cherche par nom de l'appelant et par numéro sous toute écriture", async () => {
    await get("q=06%2012%2034");
    const { AND, take } = listQuery();
    expect(take).toBe(200);
    expect(AND[1]).toEqual({
      OR: [
        { callSummary: { callerName: { contains: "06 12 34", mode: "insensitive" } } },
        { metadata: { path: ["fromNumber"], string_contains: "61234" } },
      ],
    });
  });

  it("garde le filtre d'état à côté de la recherche", async () => {
    await get("q=Martin&status=done");
    const { AND } = listQuery();
    expect(AND[0]).toEqual({ handledAt: { not: null } });
    expect(AND[1].OR).toHaveLength(1);
  });
});

describe("GET /calls : « Afficher plus »", () => {
  it("annonce d'autres appels quand la liste est pleine", async () => {
    findMany.mockImplementation(async (args: { take?: number }) =>
      args.take ? Array.from({ length: args.take }, (_, i) => call(i)) : []
    );
    const body = await get("limit=65");
    expect(body.recent).toHaveLength(65);
    expect(body).toMatchObject({ hasMore: true, atMax: false });
  });

  it("signale le maximum atteint", async () => {
    findMany.mockImplementation(async (args: { take?: number }) =>
      args.take && args.take > 50 ? Array.from({ length: args.take }, (_, i) => call(i)) : []
    );
    const body = await get("status=done&limit=9999");
    expect(body).toMatchObject({ hasMore: true, atMax: true });
  });

  it("n'annonce rien quand tout tient dans la liste", async () => {
    findMany.mockImplementation(async (args: { take?: number }) => (args.take ? [call(1)] : []));
    expect(await get("")).toMatchObject({ hasMore: false, atMax: false });
  });
});
