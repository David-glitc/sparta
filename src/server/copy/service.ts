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
import { type CopyFill, type CopyFollowView, type CopyingSummary, type FollowSpec, type FollowStatus, type LeaderFill, type LeaderProfile, type StatusSpec } from "./model";

export interface CopyService {
  follow(s: FollowSpec): Promise<CopyFollowView>;
  setStatus(s: StatusSpec): Promise<void>;
  copying(followerHandle: string): Promise<CopyingSummary>;
  leader(handle: string): Promise<LeaderProfile>;
  onLeaderFill(f: LeaderFill): Promise<number>;
}

export interface CopyDaos {
  traderOrders: TraderOrdersDao;
  follows: FollowsDao;
  fills: FillsDao;
}

export const LIMITS = {
  minPerTradeUsd: 1,
  maxPerTradeUsd: 500,
  minBudgetUsd: 5,
  maxBudgetUsd: 5_000,
  minMaxPrice: 0.05,
  maxMaxPrice: 0.99,
  maxActiveFollows: 20,
  recentFills: 20,
  recentOrders: 10,
};

const HANDLE = /^[a-z0-9_]{2,30}$/;
const STATUSES: FollowStatus[] = ["active", "paused", "stopped"];

export function normalizeHandle(raw: unknown): string {
  const h = typeof raw === "string" ? raw.trim().replace(/^@/, "").toLowerCase() : "";
  if (!HANDLE.test(h)) throw ErrInvalidHandle;

  return h;
}

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

function validateFollow(s: FollowSpec): FollowSpec {
  const followerHandle = normalizeHandle(s.followerHandle);
  const leaderHandle = normalizeHandle(s.leaderHandle);
  if (followerHandle === leaderHandle) throw ErrSelfCopy;
  const perTradeUsd = money(Number(s.perTradeUsd));
  const budgetUsd = money(Number(s.budgetUsd));
  const maxPrice = Number(s.maxPrice);
  if (!(perTradeUsd >= LIMITS.minPerTradeUsd && perTradeUsd <= LIMITS.maxPerTradeUsd)) throw ErrInvalidAmount;
  if (!(budgetUsd >= LIMITS.minBudgetUsd && budgetUsd <= LIMITS.maxBudgetUsd) || budgetUsd < perTradeUsd) throw ErrInvalidAmount;
  if (!(maxPrice >= LIMITS.minMaxPrice && maxPrice <= LIMITS.maxMaxPrice)) throw ErrInvalidMaxPrice;

  return { followerHandle, leaderHandle, perTradeUsd, budgetUsd, maxPrice };
}

export function newCopyService(d: CopyDaos, newId: () => string, now: () => Date): CopyService {
  return {
    async follow(spec) {
      const s = validateFollow(spec);
      const existing = (await d.follows.listForFollower(s.followerHandle)).find((f) => f.leaderHandle === s.leaderHandle);
      if (!existing || existing.status !== "active") {
        if ((await d.follows.countActiveForFollower(s.followerHandle)) >= LIMITS.maxActiveFollows) throw ErrTooManyFollows;
      }
      const at = now().toISOString();
      await d.follows.upsert({ id: existing?.id ?? newId(), ...s, status: "active", createdAt: existing?.createdAt ?? at, updatedAt: at });

      const saved = (await d.follows.listForFollower(s.followerHandle)).find((f) => f.leaderHandle === s.leaderHandle);
      if (!saved) throw ErrFollowNotFound;

      return saved;
    },

    async setStatus(spec) {
      if (!STATUSES.includes(spec.status)) throw ErrInvalidStatus;
      const follower = normalizeHandle(spec.followerHandle);
      const f = await d.follows.get(spec.followId);
      if (!f || f.followerHandle !== follower) throw ErrFollowNotFound;

      await d.follows.setStatus(f.id, spec.status, now().toISOString());
    },

    async copying(followerHandle) {
      const h = normalizeHandle(followerHandle);
      const [follows, recentFills] = await Promise.all([d.follows.listForFollower(h), d.fills.recentForFollower(h, LIMITS.recentFills)]);

      return { follows, recentFills };
    },

    async leader(handle) {
      const h = normalizeHandle(handle);
      const [copiers, recentOrders] = await Promise.all([d.follows.countCopiers(h), d.traderOrders.recent(h, LIMITS.recentOrders)]);

      return { handle: h, copiers, recentOrders };
    },

    async onLeaderFill({ order, marketPrice, takerFeeBps }) {
      const leader = normalizeHandle(order.traderHandle);
      await d.traderOrders.insert({ ...order, traderHandle: leader });
      // v1 mirrors entries only: a follower's exit depends on their own position, which needs per-user portfolios first.
      if (order.side !== "buy") return 0;

      const follows = await d.follows.activeForLeader(leader);
      const at = now().toISOString();
      let filled = 0;
      for (const f of follows) {
        if (f.followerHandle === leader) continue;
        const fill: CopyFill = {
          id: `${f.id}:${order.orderId}`,
          followId: f.id,
          leaderOrderId: order.orderId,
          followerHandle: f.followerHandle,
          leaderHandle: leader,
          marketId: order.marketId,
          marketQuestion: order.marketQuestion,
          outcome: order.outcome,
          status: "filled",
          amountUsd: f.perTradeUsd,
          shares: Number(((f.perTradeUsd * (1 - takerFeeBps / 10_000)) / Math.max(marketPrice, 0.01)).toFixed(3)),
          price: marketPrice,
          reason: null,
          createdAt: at,
        };
        if (marketPrice > f.maxPrice) {
          await d.fills.insertSkipped({
            ...fill,
            status: "skipped",
            shares: 0,
            reason: `Price ${Math.round(marketPrice * 100)}¢ was above your ${Math.round(f.maxPrice * 100)}¢ limit`,
          });
          continue;
        }
        if (await d.fills.insertWithinBudget(fill)) {
          filled++;
          continue;
        }
        await d.fills.insertSkipped({ ...fill, status: "skipped", shares: 0, reason: "Copy budget used up" });
      }

      return filled;
    },
  };
}
