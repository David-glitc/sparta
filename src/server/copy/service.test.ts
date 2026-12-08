import { describe, expect, it } from "vitest";
import { type FillsDao } from "./dao/fills";
import { type FollowsDao } from "./dao/follows";
import { type TraderOrdersDao } from "./dao/trader-orders";
import {
  ErrFollowNotFound,
  ErrInvalidAmount,
  ErrInvalidHandle,
  ErrInvalidMaxPrice,
  ErrInvalidStatus,
  ErrSelfCopy,
  ErrTooManyFollows,
} from "./errors";
import { type CopyFill, type CopyFollow, type FollowSpec, type FollowStatus, type TraderOrder } from "./model";
import { LIMITS, newCopyService, normalizeHandle } from "./service";

// In-memory stand-ins for the D1 DAOs. insertWithinBudget mirrors the real DAO's rule: a fill is
// stored only if the follow's filled amount stays within its budget.
function fakeDaos() {
  const follows = new Map<string, CopyFollow>();
  const fills: CopyFill[] = [];
  const orders: TraderOrder[] = [];
  const spent = (followId: string) =>
    fills.filter((f) => f.followId === followId && f.status === "filled").reduce((s, f) => s + f.amountUsd, 0);

  const followsDao: FollowsDao = {
    get: (id) => Promise.resolve(follows.get(id) ?? null),
    listForFollower: (h) =>
      Promise.resolve(
        [...follows.values()]
          .filter((f) => f.followerHandle === h)
          .map((f) => ({ ...f, spentUsd: spent(f.id), fills: fills.filter((x) => x.followId === f.id).length })),
      ),
    activeForLeader: (h) => Promise.resolve([...follows.values()].filter((f) => f.leaderHandle === h && f.status === "active")),
    countActiveForFollower: (h) =>
      Promise.resolve([...follows.values()].filter((f) => f.followerHandle === h && f.status === "active").length),
    countCopiers: (h) => Promise.resolve([...follows.values()].filter((f) => f.leaderHandle === h && f.status === "active").length),
    upsert: (f) => {
      follows.set(f.id, f);
      return Promise.resolve();
    },
    setStatus: (id, status: FollowStatus, updatedAt) => {
      const f = follows.get(id);
      if (f) follows.set(id, { ...f, status, updatedAt });
      return Promise.resolve();
    },
  };
  const fillsDao: FillsDao = {
    recentForFollower: (h, limit) => Promise.resolve(fills.filter((f) => f.followerHandle === h).slice(-limit)),
    insertWithinBudget: (f) => {
      const follow = follows.get(f.followId);
      if (!follow || spent(f.followId) + f.amountUsd > follow.budgetUsd) return Promise.resolve(false);
      fills.push(f);
      return Promise.resolve(true);
    },
    insertSkipped: (f) => {
      fills.push(f);
      return Promise.resolve();
    },
  };
  const ordersDao: TraderOrdersDao = {
    recent: (h, limit) => Promise.resolve(orders.filter((o) => o.traderHandle === h).slice(-limit)),
    insert: (o) => {
      orders.push(o);
      return Promise.resolve();
    },
  };

  let ids = 0;
  const service = newCopyService(
    { follows: followsDao, fills: fillsDao, traderOrders: ordersDao },
    () => `follow-${String(++ids)}`,
    () => new Date("2026-12-08T12:00:00Z"),
  );
  return { service, follows, fills, orders };
}

const spec: FollowSpec = { followerHandle: "ana", leaderHandle: "ben", perTradeUsd: 10, budgetUsd: 25, maxPrice: 0.8 };

function buy(orderId: string, overrides: Partial<TraderOrder> = {}): TraderOrder {
  return {
    orderId,
    traderHandle: "ben",
    marketId: "m1",
    marketQuestion: "Will Arsenal win?",
    side: "buy",
    outcome: "yes",
    amountUsd: 50,
    price: 0.6,
    createdAt: "2026-12-08T12:00:00Z",
    ...overrides,
  };
}

describe("normalizeHandle", () => {
  it("trims, drops a leading @ and lower-cases", () => {
    expect(normalizeHandle("  @Ana_1 ")).toBe("ana_1");
  });

  it("rejects handles that are too short, have other characters, or aren't strings", () => {
    for (const bad of ["a", "has space", "semi;colon", "x".repeat(31), 42, null]) {
      expect(() => normalizeHandle(bad)).toThrow(ErrInvalidHandle);
    }
  });
});

describe("follow", () => {
  it("saves an active follow with normalised handles", async () => {
    const { service } = fakeDaos();
    const saved = await service.follow({ ...spec, followerHandle: "@Ana", leaderHandle: "BEN" });
    expect(saved).toMatchObject({ followerHandle: "ana", leaderHandle: "ben", status: "active", perTradeUsd: 10 });
  });

  it("refuses to copy yourself", async () => {
    const { service } = fakeDaos();
    await expect(service.follow({ ...spec, leaderHandle: "@ANA" })).rejects.toBe(ErrSelfCopy);
  });

  it("rejects amounts and budgets outside the limits, and a budget smaller than one trade", async () => {
    const { service } = fakeDaos();
    for (const bad of [
      { perTradeUsd: 0.5 },
      { perTradeUsd: 501 },
      { budgetUsd: 4 },
      { budgetUsd: 5001 },
      { perTradeUsd: 20, budgetUsd: 10 },
      { perTradeUsd: Number.NaN },
    ]) {
      await expect(service.follow({ ...spec, ...bad })).rejects.toBe(ErrInvalidAmount);
    }
  });

  it("rejects a max price outside 5¢–99¢", async () => {
    const { service } = fakeDaos();
    await expect(service.follow({ ...spec, maxPrice: 0.01 })).rejects.toBe(ErrInvalidMaxPrice);
    await expect(service.follow({ ...spec, maxPrice: 1 })).rejects.toBe(ErrInvalidMaxPrice);
  });

  it("updates an existing follow instead of adding a second one", async () => {
    const { service, follows } = fakeDaos();
    const first = await service.follow(spec);
    const second = await service.follow({ ...spec, perTradeUsd: 15 });
    expect(second.id).toBe(first.id);
    expect(second.perTradeUsd).toBe(15);
    expect(follows.size).toBe(1);
  });

  it("stops a follower from copying more than the maximum number of traders", async () => {
    const { service } = fakeDaos();
    for (let i = 0; i < LIMITS.maxActiveFollows; i++) {
      await service.follow({ ...spec, leaderHandle: `leader_${String(i)}` });
    }
    await expect(service.follow({ ...spec, leaderHandle: "one_more" })).rejects.toBe(ErrTooManyFollows);
  });
});

describe("setStatus", () => {
  it("pauses the follower's own follow", async () => {
    const { service, follows } = fakeDaos();
    const f = await service.follow(spec);
    await service.setStatus({ followId: f.id, followerHandle: "ana", status: "paused" });
    expect(follows.get(f.id)?.status).toBe("paused");
  });

  it("won't change someone else's follow", async () => {
    const { service } = fakeDaos();
    const f = await service.follow(spec);
    await expect(service.setStatus({ followId: f.id, followerHandle: "eve", status: "stopped" })).rejects.toBe(
      ErrFollowNotFound,
    );
  });

  it("rejects an unknown status", async () => {
    const { service } = fakeDaos();
    const f = await service.follow(spec);
    const status = "deleted" as FollowStatus; // what a bad request body would carry
    await expect(service.setStatus({ followId: f.id, followerHandle: "ana", status })).rejects.toBe(ErrInvalidStatus);
  });
});

describe("onLeaderFill", () => {
  it("copies a leader's buy for each active follower at their per-trade amount", async () => {
    const { service, fills } = fakeDaos();
    await service.follow(spec);
    const filled = await service.onLeaderFill({ order: buy("o1"), marketPrice: 0.5, takerFeeBps: 0 });
    expect(filled).toBe(1);
    expect(fills).toHaveLength(1);
    expect(fills[0]).toMatchObject({ followerHandle: "ana", status: "filled", amountUsd: 10, shares: 20 });
  });

  it("takes the taker fee out before working out shares", async () => {
    const { service, fills } = fakeDaos();
    await service.follow(spec);
    await service.onLeaderFill({ order: buy("o1"), marketPrice: 0.5, takerFeeBps: 100 });
    expect(fills[0]?.shares).toBeCloseTo(19.8, 3);
  });

  it("records the leader's order even when nobody copies it", async () => {
    const { service, orders } = fakeDaos();
    await service.onLeaderFill({ order: buy("o1", { traderHandle: "@BEN" }), marketPrice: 0.5, takerFeeBps: 0 });
    expect(orders).toEqual([expect.objectContaining({ orderId: "o1", traderHandle: "ben" })]);
  });

  it("doesn't copy sells", async () => {
    const { service, fills } = fakeDaos();
    await service.follow(spec);
    expect(await service.onLeaderFill({ order: buy("o1", { side: "sell" }), marketPrice: 0.5, takerFeeBps: 0 })).toBe(0);
    expect(fills).toHaveLength(0);
  });

  it("skips, with a reason, when the price is above the follower's limit", async () => {
    const { service, fills } = fakeDaos();
    await service.follow(spec);
    expect(await service.onLeaderFill({ order: buy("o1"), marketPrice: 0.85, takerFeeBps: 0 })).toBe(0);
    expect(fills[0]).toMatchObject({ status: "skipped", shares: 0, reason: "Price 85¢ was above your 80¢ limit" });
  });

  it("skips once the budget is used up", async () => {
    const { service, fills } = fakeDaos();
    await service.follow(spec); // $10 a trade, $25 budget: two fills fit, the third doesn't
    for (const id of ["o1", "o2", "o3"]) {
      await service.onLeaderFill({ order: buy(id), marketPrice: 0.5, takerFeeBps: 0 });
    }
    expect(fills.map((f) => f.status)).toEqual(["filled", "filled", "skipped"]);
    expect(fills[2]?.reason).toBe("Copy budget used up");
  });

  it("ignores paused follows", async () => {
    const { service, fills } = fakeDaos();
    const f = await service.follow(spec);
    await service.setStatus({ followId: f.id, followerHandle: "ana", status: "paused" });
    expect(await service.onLeaderFill({ order: buy("o1"), marketPrice: 0.5, takerFeeBps: 0 })).toBe(0);
    expect(fills).toHaveLength(0);
  });
});
