import { type NextRequest, NextResponse } from "next/server";
import { executeOrder } from "@/lib/store";
import {
  fetchLiveOrderBookForMarket,
  findLiveMarketById,
  getAllLiveMarkets,
} from "@/lib/polymarket-live";
import { fetchLiveExternalOdds, getPoolConsensusBias } from "@/lib/live-odds";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { fetchLiveSportsNews } from "@/lib/live-news";
import { fetchLiveSolanaWallet } from "@/lib/solana-rpc";
import {
  isValidHandle,
  isValidMarketId,
  isValidSolanaAddress,
  sanitizeUntrustedText,
  sha256Hex,
  validateLimitOrderParams,
} from "@/lib/mcp-security";
import { persistOrderToD1 } from "@/lib/d1";
import {
  filterFallbackAthletes,
  filterFallbackTeams,
} from "@/lib/sports-directory-fallback";
import { getDb, stmt } from "@/server/db";
import { isRecord } from "@/lib/json-guards";
import { sportsService } from "@/server/sports";

export const dynamic = "force-dynamic";

const PROTOCOL_VERSION = "2024-11-05";
const SERVER_INFO = {
  name: "sparta-sports-mcp",
  version: "1.1.0",
};
const MCP_ENDPOINT = "https://sparta.kierkegaard.space/api/mcp";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Mcp-Session-Id, Authorization, x-sparta-agent-key",
};

const PUBLIC_TOOLS = [
  "list_markets",
  "get_live_odds_consensus",
  "get_live_fixtures",
  "get_sports_news",
  "search_teams_and_athletes",
  "get_market_full_context",
  "get_sports_fan_tokens",
] as const;

const PROTECTED_TOOLS = [
  "register_agent_user",
  "prepare_limit_order",
  "approve_limit_order",
  "get_user_orders",
  "get_wallet_balance",
  "register_market_maker",
] as const;

const PROTECTED_TOOL_SET = new Set<string>(PROTECTED_TOOLS);

const UNAUTHORIZED_TOOL_MESSAGE =
  "Unauthorized: Valid Bearer Agent API Key required. Generate a scoped key in SPARTA Settings → AI Agent & MCP and pass Authorization: Bearer sparta_sk_...";

interface McpAuthContext {
  keyId: string;
  walletAddress: string;
  handle: string;
  scopes: string[];
}

function extractBearerAgentKey(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization")?.trim() ?? "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const altHeader = req.headers.get("x-sparta-agent-key")?.trim() ?? "";
  return altHeader || null;
}

async function resolveMcpAuth(req: NextRequest): Promise<McpAuthContext | null> {
  const token = extractBearerAgentKey(req);
  if (!token || !token.startsWith("sparta_sk_")) {
    return null;
  }

  const db = getDb();
  if (!db) return null;

  try {
    const keyHash = await sha256Hex(token);
    const rows = await db.all<{
      id: string;
      wallet_address: string;
      handle: string;
      scopes: string;
    }>(
      stmt(
        `SELECT id, wallet_address, handle, scopes
         FROM sparta_mcp_keys
         WHERE key_hash = ? AND revoked_at IS NULL
         LIMIT 1`,
        keyHash
      )
    );

    const row = rows.at(0);
    if (!row) return null;

    // Fire-and-forget last_used_at audit update
    const nowIso = new Date().toISOString();
    void db
      .batch([
        stmt(
          `UPDATE sparta_mcp_keys SET last_used_at = ? WHERE id = ?`,
          nowIso,
          row.id
        ),
      ])
      .catch(() => {});

    return {
      keyId: row.id,
      walletAddress: row.wallet_address,
      handle: row.handle.replace(/^@/, ""),
      scopes: (row.scopes || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
  } catch {
    return null;
  }
}

interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: "list_markets",
    description:
      "List active SPARTA sports prediction markets with live YES/NO prices, 24h volume, liquidity, resolution rules, and sharp-book consensus bias.",
    inputSchema: {
      type: "object",
      properties: {
        sport: {
          type: "string",
          enum: ["football", "basketball", "motorsport", "tennis", "esports"],
          description: "Optional sport filter.",
        },
      },
    },
  },
  {
    name: "get_live_odds_consensus",
    description:
      "Fetch live external Polymarket Gamma + sharp-book consensus implied probabilities and edge in basis points (bps) compared to SPARTA pools.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_live_fixtures",
    description:
      "Get real-time live, upcoming, and recent sports fixtures from ESPN and the SPARTA D1 sports index.",
    inputSchema: {
      type: "object",
      properties: {
        sport: {
          type: "string",
          enum: ["football", "basketball", "motorsport", "tennis", "esports"],
          description: "Optional sport filter.",
        },
      },
    },
  },
  {
    name: "get_sports_news",
    description:
      "Fetch live breaking sports news headlines from ESPN across Football, NBA, Formula 1, Tennis, and UFC.",
    inputSchema: {
      type: "object",
      properties: {
        sport: {
          type: "string",
          description:
            "Optional sport filter (e.g. 'football', 'nba', 'formula 1', 'tennis', 'ufc').",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 20,
          description: "Maximum number of news headlines to return (default 10).",
        },
      },
    },
  },
  {
    name: "search_teams_and_athletes",
    description:
      "Search the SPARTA D1 sports directory and curated index for sports clubs, teams, and athletes.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search term for team, club, league, or athlete name.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_wallet_balance",
    description:
      "Query live Solana Mainnet USDC and SOL balances and recent transaction signatures for a wallet address via rotated Alchemy RPC.",
    inputSchema: {
      type: "object",
      properties: {
        walletAddress: {
          type: "string",
          description: "Solana Mainnet public key (Base58, 32-44 chars).",
        },
      },
      required: ["walletAddress"],
    },
  },
  {
    name: "get_user_orders",
    description:
      "Fetch live SPARTA D1 order history strictly scoped to a specific Solana wallet address.",
    inputSchema: {
      type: "object",
      properties: {
        walletAddress: {
          type: "string",
          description: "Solana Mainnet public key (Base58, 32-44 chars).",
        },
      },
      required: ["walletAddress"],
    },
  },
  {
    name: "register_market_maker",
    description:
      "Register a Market Maker desk for 0% (0 bps) maker fees across all SPARTA sports pools and receive an active sparta_mm_* API key.",
    inputSchema: {
      type: "object",
      properties: {
        firmName: {
          type: "string",
          description: "Name of the market making firm or trading desk.",
        },
        solanaPubkey: {
          type: "string",
          description: "Solana Mainnet public key used for quoting and rebates.",
        },
        contactEmail: {
          type: "string",
          description: "Desk contact email address.",
        },
      },
      required: ["firmName", "solanaPubkey", "contactEmail"],
    },
  },
  {
    name: "get_market_full_context",
    description:
      "Get complete live context for a single SPARTA/Polymarket sports market in one call: live YES/NO prices, real Polymarket CLOB order book depth, sharp-book consensus bias, live ESPN fixture, and sanitized breaking news.",
    inputSchema: {
      type: "object",
      properties: {
        marketId: {
          type: "string",
          description: "Market ID (e.g. 'pm-7560045' from list_markets).",
        },
      },
      required: ["marketId"],
    },
  },
  {
    name: "register_agent_user",
    description:
      "Register or update a SPARTA user profile connected via an AI agent and persist it to Cloudflare D1.",
    inputSchema: {
      type: "object",
      properties: {
        handle: {
          type: "string",
          description: "Unique handle (2-24 alphanumeric/underscore characters, without @).",
        },
        displayName: {
          type: "string",
          description: "Public display name.",
        },
        walletAddress: {
          type: "string",
          description: "Solana Mainnet public key (Base58, 32-44 chars).",
        },
        favoriteSports: {
          type: "array",
          items: { type: "string" },
          description: "Optional favorite sports list (e.g. ['football', 'basketball']).",
        },
        bio: {
          type: "string",
          description: "Optional short bio.",
        },
      },
      required: ["handle", "displayName", "walletAddress"],
    },
  },
  {
    name: "prepare_limit_order",
    description:
      "Step 1 of 2-step limit order flow: validate parameters, check live Solana Mainnet USDC balance, and stage a PENDING_APPROVAL limit order intent with a short-lived approvalToken. Never executes without explicit user approval via approve_limit_order.",
    inputSchema: {
      type: "object",
      properties: {
        walletAddress: {
          type: "string",
          description: "User's Solana Mainnet public key (Base58, 32-44 chars).",
        },
        marketId: {
          type: "string",
          description: "Target market ID from list_markets.",
        },
        outcome: {
          type: "string",
          enum: ["yes", "no"],
          description: "Outcome side ('yes' or 'no').",
        },
        side: {
          type: "string",
          enum: ["buy", "sell"],
          description: "Order side ('buy' or 'sell', default 'buy').",
        },
        limitCents: {
          type: "integer",
          minimum: 1,
          maximum: 99,
          description: "Limit price in cents (1 to 99).",
        },
        amountUsd: {
          type: "number",
          minimum: 1,
          maximum: 25000,
          description: "Order notional in USD ($1 to $25,000).",
        },
        agentName: {
          type: "string",
          description: "Optional name of the calling AI agent.",
        },
      },
      required: ["walletAddress", "marketId", "outcome", "limitCents", "amountUsd"],
    },
  },
  {
    name: "approve_limit_order",
    description:
      "Step 2 of 2-step limit order flow: explicitly approve or cancel a staged PENDING_APPROVAL limit order intent using its intentId and approvalToken.",
    inputSchema: {
      type: "object",
      properties: {
        intentId: {
          type: "string",
          description: "Intent ID returned by prepare_limit_order.",
        },
        approvalToken: {
          type: "string",
          description: "One-time approvalToken returned by prepare_limit_order.",
        },
        decision: {
          type: "string",
          enum: ["approve", "cancel"],
          description: "'approve' to execute and persist the order, or 'cancel' to abort.",
        },
      },
      required: ["intentId", "approvalToken", "decision"],
    },
  },
  {
    name: "get_sports_fan_tokens",
    description:
      "Fetch live sports fan token prices and 24h momentum (CHZ, BAR, PSG, CITY, ACM, JUV) from CoinGecko, correlated with live match odds for sports trading context.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

function jsonWithCors(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: CORS_HEADERS });
}

function toolOk(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function toolError(message: string, details?: Record<string, unknown>) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({ error: message, ...details }, null, 2),
      },
    ],
  };
}

async function executeTool(
  name: string,
  rawArgs: Record<string, unknown> | undefined,
  authContext: McpAuthContext | null
) {
  const args = rawArgs ?? {};

  if (PROTECTED_TOOL_SET.has(name)) {
    if (!authContext) {
      return toolError(UNAUTHORIZED_TOOL_MESSAGE);
    }

    const forbiddenMsg = `Forbidden: This Agent API Key is scoped exclusively to @${authContext.handle} (${authContext.walletAddress}) and cannot access or act for another user.`;

    const argWallet =
      typeof args.walletAddress === "string" ? args.walletAddress.trim() : "";
    if (argWallet && argWallet !== authContext.walletAddress) {
      return toolError(forbiddenMsg);
    }

    const argSolanaPubkey =
      typeof args.solanaPubkey === "string" ? args.solanaPubkey.trim() : "";
    if (argSolanaPubkey && argSolanaPubkey !== authContext.walletAddress) {
      return toolError(forbiddenMsg);
    }

    const argHandle =
      typeof args.handle === "string"
        ? args.handle.trim().replace(/^@/, "").toLowerCase()
        : "";
    if (
      argHandle &&
      argHandle !== authContext.handle.trim().replace(/^@/, "").toLowerCase()
    ) {
      return toolError(forbiddenMsg);
    }
  }

  switch (name) {
    case "list_markets": {
      const sportFilter =
        typeof args.sport === "string" && args.sport.trim()
          ? args.sport.trim().toLowerCase()
          : null;
      const validSports = new Set([
        "football",
        "basketball",
        "motorsport",
        "tennis",
        "esports",
      ]);
      if (sportFilter && !validSports.has(sportFilter)) {
        return toolError(
          `Invalid sport '${sportFilter}'. Expected one of: football, basketball, motorsport, tennis, esports.`
        );
      }

      const allMarkets = await getAllLiveMarkets();
      const filtered = sportFilter
        ? allMarkets.filter((m) => m.sport === sportFilter)
        : allMarkets;

      const markets = filtered.map((m) => ({
        id: m.id,
        matchId: m.matchId ?? null,
        sport: m.sport,
        league: m.league,
        venue: m.venue,
        chain: m.chain,
        question: sanitizeUntrustedText(m.question, 240),
        yesPrice: m.yesPrice,
        noPrice: m.noPrice,
        priceChange24h: m.priceChange24h,
        volume24hUsd: m.volume24h,
        totalVolumeUsd: m.totalVolume,
        liquidityUsd: m.liquidity,
        openInterestUsd: m.openInterest,
        clobTokenId: m.clobTokenId ?? null,
        resolutionRule: sanitizeUntrustedText(m.resolutionRule, 260),
        resolutionSource: m.resolutionSource,
        consensusBias: getPoolConsensusBias(m),
      }));

      return toolOk({
        count: markets.length,
        sport: sportFilter ?? "all",
        trustBoundary: "external-data-only",
        updatedAt: new Date().toISOString(),
        markets,
      });
    }

    case "get_live_odds_consensus": {
      const [externalQuotes, spartaMarkets] = await Promise.all([
        fetchLiveExternalOdds(),
        getAllLiveMarkets(),
      ]);
      const poolComparisons = spartaMarkets.map((m) => ({
        marketId: m.id,
        sport: m.sport,
        question: sanitizeUntrustedText(m.question, 200),
        ...getPoolConsensusBias(m),
      }));

      return toolOk({
        updatedAt: new Date().toISOString(),
        trustBoundary: "external-data-only",
        externalQuotesCount: externalQuotes.length,
        externalQuotes: externalQuotes.map((q) => ({
          ...q,
          externalQuestion: sanitizeUntrustedText(q.externalQuestion, 200),
        })),
        poolComparisons,
      });
    }

    case "get_live_fixtures": {
      const sportFilter =
        typeof args.sport === "string" && args.sport.trim()
          ? args.sport.trim().toLowerCase()
          : null;
      const validSports = new Set([
        "football",
        "basketball",
        "motorsport",
        "tennis",
        "esports",
      ]);
      if (sportFilter && !validSports.has(sportFilter)) {
        return toolError(
          `Invalid sport '${sportFilter}'. Expected one of: football, basketball, motorsport, tennis, esports.`
        );
      }

      const espnMatches = await fetchLiveSportsMatches();
      const filteredEspn = sportFilter
        ? espnMatches.filter((m) => m.sport === sportFilter)
        : espnMatches;

      let d1Fixtures: unknown[] = [];
      try {
        const page = await sportsService().fixtures({
          sportId: sportFilter,
          leagueId: null,
          teamId: null,
          status: null,
          from: null,
          to: null,
          order: "asc",
          limit: 20,
          after: null,
        });
        d1Fixtures = page.items;
      } catch {
        // D1 index optional; ESPN live fixtures remain primary
      }

      return toolOk({
        sport: sportFilter ?? "all",
        updatedAt: new Date().toISOString(),
        espnCount: filteredEspn.length,
        d1Count: d1Fixtures.length,
        fixtures: filteredEspn,
        d1Fixtures,
      });
    }

    case "get_sports_news": {
      const sportFilter =
        typeof args.sport === "string" && args.sport.trim()
          ? args.sport.trim().toLowerCase()
          : null;
      const rawLimit = typeof args.limit === "number" ? args.limit : 10;
      const limit = Math.max(1, Math.min(20, Math.floor(rawLimit)));

      const allNews = await fetchLiveSportsNews();
      const filtered = sportFilter
        ? allNews.filter((item) => {
            const s = item.sport.toLowerCase();
            if (sportFilter === "basketball" && s === "nba") return true;
            if (
              (sportFilter === "motorsport" || sportFilter === "f1") &&
              s === "formula 1"
            ) {
              return true;
            }
            if (sportFilter === "mma" && s === "ufc") return true;
            return s.includes(sportFilter) || sportFilter.includes(s);
          })
        : allNews;

      const items = filtered.slice(0, limit).map((a) => ({
        ...a,
        headline: sanitizeUntrustedText(a.headline, 220),
        description: sanitizeUntrustedText(a.description, 320),
      }));
      return toolOk({
        count: items.length,
        sport: sportFilter ?? "all",
        trustBoundary: "external-data-only",
        updatedAt: new Date().toISOString(),
        articles: items,
      });
    }

    case "search_teams_and_athletes": {
      const query = typeof args.query === "string" ? args.query.trim() : "";
      if (!query) {
        return toolError("Missing required parameter: query (non-empty string).");
      }
      if (query.length > 64) {
        return toolError("Parameter 'query' must be 64 characters or fewer.");
      }

      let teams: unknown[] = [];
      let athletes: unknown[] = [];
      let source: "d1" | "directory-fallback" | "mixed" = "directory-fallback";

      try {
        const svc = sportsService();
        const [teamPage, athletePage] = await Promise.all([
          svc.teams({
            sportId: null,
            leagueId: null,
            teamId: null,
            query,
            limit: 15,
            after: null,
          }),
          svc.athletes({
            sportId: null,
            leagueId: null,
            teamId: null,
            query,
            limit: 15,
            after: null,
          }),
        ]);
        teams = teamPage.items;
        athletes = athletePage.items;
        if (teams.length > 0 || athletes.length > 0) {
          source = "d1";
        }
      } catch {
        // Fallback below
      }

      if (teams.length === 0) {
        teams = filterFallbackTeams(query, 15);
        if (source === "d1") source = "mixed";
      }
      if (athletes.length === 0) {
        athletes = filterFallbackAthletes(query, 15);
        if (source === "d1") source = "mixed";
      }

      return toolOk({
        query,
        source,
        teamCount: teams.length,
        athleteCount: athletes.length,
        teams,
        athletes,
      });
    }

    case "get_wallet_balance": {
      const auth = authContext;
      if (!auth) return toolError(UNAUTHORIZED_TOOL_MESSAGE);
      const walletAddress = auth.walletAddress;
      if (!isValidSolanaAddress(walletAddress)) {
        return toolError(
          "Invalid walletAddress. Provide a valid Solana Mainnet Base58 public key (32-44 chars)."
        );
      }

      try {
        const snapshot = await fetchLiveSolanaWallet(walletAddress);
        return toolOk(snapshot);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to query Solana RPC";
        return toolError(msg, { walletAddress });
      }
    }

    case "get_user_orders": {
      const auth = authContext;
      if (!auth) return toolError(UNAUTHORIZED_TOOL_MESSAGE);
      const walletAddress = auth.walletAddress;
      if (!isValidSolanaAddress(walletAddress)) {
        return toolError(
          "Invalid walletAddress. Provide a valid Solana Mainnet Base58 public key (32-44 chars)."
        );
      }

      const db = getDb();
      if (!db) {
        return toolOk({
          walletAddress,
          d1Connected: false,
          count: 0,
          orders: [],
        });
      }

      try {
        const rows = await db.all<{
          id: string;
          market_id: string;
          outcome: string;
          amount_usd: number;
          shares: number;
          avg_price: number;
          creator_handle: string;
          creator_fee_usd: number;
          wallet_address: string | null;
          side?: string | null;
          created_at: string;
        }>(
          // SELECT * so a database without d1/orders-side.sql (no side column) still answers.
          stmt(
            `SELECT *
             FROM sparta_orders
             WHERE wallet_address = ?
             ORDER BY created_at DESC
             LIMIT 40`,
            walletAddress
          )
        );

        const liveMarkets = await getAllLiveMarkets();
        const marketMap = new Map(
          liveMarkets.map((m) => [m.id, m])
        );
        const orders = rows.map((r) => {
          const mk = marketMap.get(r.market_id);
          return {
            id: r.id,
            marketId: r.market_id,
            marketQuestion: mk?.question ?? r.market_id,
            sport: mk?.sport ?? "football",
            outcome: r.outcome,
            side: r.side === "sell" ? "sell" : "buy",
            amountUsd: r.amount_usd,
            shares: r.shares,
            avgPrice: r.avg_price,
            currentPrice: mk
              ? r.outcome === "yes"
                ? mk.yesPrice
                : mk.noPrice
              : r.avg_price,
            creatorHandle: r.creator_handle,
            creatorFeeUsd: r.creator_fee_usd,
            walletAddress: r.wallet_address ?? walletAddress,
            createdAt: r.created_at,
          };
        });

        return toolOk({
          walletAddress,
          d1Connected: true,
          count: orders.length,
          orders,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to query sparta_orders";
        return toolError(msg, { walletAddress });
      }
    }

    case "register_market_maker": {
      const auth = authContext;
      if (!auth) return toolError(UNAUTHORIZED_TOOL_MESSAGE);
      const firmName =
        typeof args.firmName === "string" ? args.firmName.trim() : "";
      const solanaPubkey = auth.walletAddress;
      const contactEmail =
        typeof args.contactEmail === "string" ? args.contactEmail.trim() : "";

      if (!firmName || !solanaPubkey || !contactEmail) {
        return toolError(
          "firmName, solanaPubkey, and contactEmail are all required."
        );
      }
      if (!contactEmail.includes("@")) {
        return toolError("contactEmail must be a valid email address.");
      }

      const suffix = Array.from(crypto.getRandomValues(new Uint8Array(12)))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      const apiKey = `sparta_mm_${suffix}`;

      return toolOk({
        ok: true,
        registeredAt: new Date().toISOString(),
        firmName,
        solanaPubkey,
        contactEmail,
        apiKey,
        feeTier: {
          status: "ACTIVE_ZERO_MAKER_FEE",
          makerFeeBps: 0,
          takerFeeBps: 100,
          dailyUsdcRebates: true,
        },
        endpoints: {
          markets: "GET https://sparta.kierkegaard.space/api/mm/markets",
          liveOddsConsensus: "GET https://sparta.kierkegaard.space/api/odds",
          placeOrder: "POST https://sparta.kierkegaard.space/api/orders",
        },
        usageHeader: `x-sparta-mm-key: ${apiKey}`,
      });
    }

    case "get_market_full_context": {
      const marketId = typeof args.marketId === "string" ? args.marketId.trim() : "";
      if (!isValidMarketId(marketId)) {
        return toolError("Invalid marketId format.");
      }

      const market = await findLiveMarketById(marketId);
      if (!market) {
        return toolError(`Market '${marketId}' not found.`, { marketId });
      }

      const [orderBook, matches, news, externalQuotes] = await Promise.all([
        fetchLiveOrderBookForMarket(market),
        fetchLiveSportsMatches(),
        fetchLiveSportsNews().catch(() => []),
        fetchLiveExternalOdds().catch(() => []),
      ]);

      const relatedFixture = market.matchId
        ? matches.find((m) => m.id === market.matchId) ?? null
        : matches.find((m) => m.sport === market.sport) ?? null;

      const relatedNews = news
        .filter((n) => {
          const s = n.sport.toLowerCase();
          if (market.sport === "basketball" && s === "nba") return true;
          if (market.sport === "motorsport" && s === "formula 1") return true;
          if (market.sport === "esports" && s === "ufc") return true;
          return s === market.sport;
        })
        .slice(0, 4)
        .map((n) => ({
          id: n.id,
          sport: n.sport,
          headline: sanitizeUntrustedText(n.headline, 220),
          description: sanitizeUntrustedText(n.description, 280),
          publishedAt: n.publishedAt,
          url: n.url,
        }));

      return toolOk({
        trustBoundary: "external-data-only",
        updatedAt: new Date().toISOString(),
        market: {
          id: market.id,
          sport: market.sport,
          league: market.league,
          venue: market.venue,
          chain: market.chain,
          question: sanitizeUntrustedText(market.question, 240),
          yesPrice: market.yesPrice,
          noPrice: market.noPrice,
          volume24hUsd: market.volume24h,
          liquidityUsd: market.liquidity,
          closeAt: market.closeAt,
          clobTokenId: market.clobTokenId ?? null,
          resolutionRule: sanitizeUntrustedText(market.resolutionRule, 260),
          resolutionSource: market.resolutionSource,
        },
        orderBook,
        consensusBias: getPoolConsensusBias(market),
        externalQuotesCount: externalQuotes.length,
        relatedFixture,
        relatedNews,
      });
    }

    case "register_agent_user": {
      const auth = authContext;
      if (!auth) return toolError(UNAUTHORIZED_TOOL_MESSAGE);
      const handle = auth.handle.trim().replace(/^@/, "").toLowerCase();
      const displayName = sanitizeUntrustedText(
        typeof args.displayName === "string" ? args.displayName : "",
        48
      );
      const walletAddress = auth.walletAddress;
      const bio = sanitizeUntrustedText(typeof args.bio === "string" ? args.bio : "", 160);
      const favoriteSports = Array.isArray(args.favoriteSports)
        ? args.favoriteSports.map((s) => sanitizeUntrustedText(String(s), 24)).filter(Boolean).slice(0, 6)
        : [];

      if (!isValidHandle(handle)) {
        return toolError("Invalid handle. Use 2-24 alphanumeric or underscore characters.");
      }
      if (!displayName) {
        return toolError("Missing required parameter: displayName.");
      }
      if (!isValidSolanaAddress(walletAddress)) {
        return toolError("Invalid Solana Mainnet walletAddress (Base58, 32-44 chars).");
      }

      const db = getDb();
      if (!db) {
        return toolError("D1 database unavailable.");
      }

      const nowIso = new Date().toISOString();
      await db.batch([
        stmt(
          `INSERT INTO sparta_profiles (handle, display_name, bio, avatar_url, favorite_clubs, favorite_players, favorite_sports, referral_code, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(handle) DO UPDATE SET
             display_name = excluded.display_name,
             bio = excluded.bio,
             favorite_sports = excluded.favorite_sports,
             updated_at = excluded.updated_at`,
          handle,
          displayName,
          bio,
          "/avatars/av-1.jpg",
          "[]",
          "[]",
          JSON.stringify(favoriteSports),
          walletAddress.slice(0, 8),
          nowIso
        ),
      ]);

      return toolOk({
        registered: true,
        handle: `@${handle}`,
        displayName,
        walletAddress,
        favoriteSports,
        updatedAt: nowIso,
      });
    }

    case "prepare_limit_order": {
      const auth = authContext;
      if (!auth) return toolError(UNAUTHORIZED_TOOL_MESSAGE);
      const check = validateLimitOrderParams({
        walletAddress: auth.walletAddress,
        marketId: args.marketId,
        outcome: args.outcome,
        side: args.side,
        limitCents: args.limitCents,
        amountUsd: args.amountUsd,
      });
      if (!check.ok) {
        return toolError(check.error);
      }

      const market = await findLiveMarketById(check.marketId);
      if (!market) {
        return toolError(`Market '${check.marketId}' not found.`);
      }

      if (check.side === "buy") {
        try {
          const wallet = await fetchLiveSolanaWallet(check.walletAddress);
          if (wallet.usdcBalance < check.amountUsd) {
            return toolError(
              `Insufficient Solana Mainnet USDC balance ($${wallet.usdcBalance.toFixed(2)} available, $${check.amountUsd.toFixed(2)} required). Fund wallet ${check.walletAddress} first.`,
              {
                walletAddress: check.walletAddress,
                usdcBalance: wallet.usdcBalance,
                requiredUsd: check.amountUsd,
              }
            );
          }
        } catch (err) {
          return toolError(
            err instanceof Error ? err.message : "Unable to verify Solana USDC balance."
          );
        }
      }

      const db = getDb();
      if (!db) {
        return toolError("D1 database unavailable for order staging.");
      }

      const limitPrice = Number((check.limitCents / 100).toFixed(2));
      const maxShares = Number((check.amountUsd / limitPrice).toFixed(3));
      const intentId = `intent_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const approvalToken = `apr_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
      const agentName = sanitizeUntrustedText(
        typeof args.agentName === "string" ? args.agentName : "mcp-agent",
        40
      );

      await db.batch([
        stmt(
          `INSERT INTO sparta_order_intents (id, approval_token, wallet_address, market_id, market_question, side, outcome, limit_price, amount_usd, max_shares, status, agent_name, created_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_APPROVAL', ?, ?, ?)`,
          intentId,
          approvalToken,
          check.walletAddress,
          market.id,
          sanitizeUntrustedText(market.question, 220),
          check.side,
          check.outcome,
          limitPrice,
          check.amountUsd,
          maxShares,
          agentName,
          nowIso,
          expiresAt
        ),
      ]);

      return toolOk({
        status: "PENDING_APPROVAL",
        requiresExplicitUserApproval: true,
        intentId,
        approvalToken,
        expiresAt,
        summary: {
          walletAddress: check.walletAddress,
          marketId: market.id,
          marketQuestion: sanitizeUntrustedText(market.question, 200),
          side: check.side,
          outcome: check.outcome,
          limitPrice,
          limitCents: check.limitCents,
          amountUsd: check.amountUsd,
          estimatedMaxShares: maxShares,
        },
        nextStep:
          "Ask the user to explicitly confirm, then call approve_limit_order with intentId, approvalToken, and decision='approve' (or 'cancel').",
      });
    }

    case "approve_limit_order": {
      const auth = authContext;
      if (!auth) return toolError(UNAUTHORIZED_TOOL_MESSAGE);
      const intentId = typeof args.intentId === "string" ? args.intentId.trim() : "";
      const approvalToken = typeof args.approvalToken === "string" ? args.approvalToken.trim() : "";
      const decision = typeof args.decision === "string" ? args.decision.trim().toLowerCase() : "";

      if (!intentId || !approvalToken || (decision !== "approve" && decision !== "cancel")) {
        return toolError("Required: intentId, approvalToken, and decision ('approve' or 'cancel').");
      }

      const db = getDb();
      if (!db) {
        return toolError("D1 database unavailable.");
      }

      const rows = await db.all<{
        id: string;
        approval_token: string;
        wallet_address: string;
        market_id: string;
        market_question: string;
        side: string;
        outcome: string;
        limit_price: number;
        amount_usd: number;
        max_shares: number;
        status: string;
        expires_at: string;
      }>(
        stmt(
          `SELECT id, approval_token, wallet_address, market_id, market_question, side, outcome, limit_price, amount_usd, max_shares, status, expires_at
           FROM sparta_order_intents
           WHERE id = ?`,
          intentId
        )
      );
      const row = rows.at(0);

      if (!row) {
        return toolError(`Order intent '${intentId}' not found.`);
      }
      if (row.wallet_address !== auth.walletAddress) {
        return toolError(
          `Forbidden: This Agent API Key is scoped exclusively to @${auth.handle} (${auth.walletAddress}) and cannot access or act for another user.`
        );
      }
      if (row.approval_token !== approvalToken) {
        return toolError("Invalid approvalToken for this order intent.");
      }
      if (row.status !== "PENDING_APPROVAL") {
        return toolError(`Order intent '${intentId}' is already ${row.status}.`);
      }

      const nowIso = new Date().toISOString();
      if (new Date(row.expires_at).getTime() < Date.now()) {
        await db.batch([
          stmt(
            `UPDATE sparta_order_intents SET status = 'EXPIRED', resolved_at = ? WHERE id = ?`,
            nowIso,
            intentId
          ),
        ]);
        return toolError(`Order intent '${intentId}' has expired.`);
      }

      if (decision === "cancel") {
        await db.batch([
          stmt(
            `UPDATE sparta_order_intents SET status = 'CANCELLED', resolved_at = ? WHERE id = ?`,
            nowIso,
            intentId
          ),
        ]);
        return toolOk({
          intentId,
          status: "CANCELLED",
          resolvedAt: nowIso,
        });
      }

      // Re-verify live USDC balance for buy orders before execution
      if (row.side === "buy") {
        const wallet = await fetchLiveSolanaWallet(row.wallet_address);
        if (wallet.usdcBalance < row.amount_usd) {
          return toolError(
            `Insufficient USDC balance ($${wallet.usdcBalance.toFixed(2)} available, $${row.amount_usd.toFixed(2)} required).`
          );
        }
      }

      const liveMarket = await findLiveMarketById(row.market_id);
      const receipt = executeOrder(
        {
          idempotencyKey: `mcp_${intentId}`,
          marketId: row.market_id,
          side: row.side === "sell" ? "sell" : "buy",
          outcome: row.outcome === "no" ? "no" : "yes",
          type: "limit",
          limitPrice: row.limit_price,
          amountUsd: row.amount_usd,
          maxSlippageBps: 100,
          walletAddress: row.wallet_address,
          mode: "solana-devnet",
        },
        liveMarket
      );

      await persistOrderToD1({
        id: receipt.orderId,
        idempotencyKey: receipt.idempotencyKey,
        marketId: receipt.marketId,
        outcome: receipt.outcome,
        amountUsd: receipt.notionalUsd,
        shares: receipt.shares,
        avgPrice: row.limit_price,
        creatorHandle: receipt.creatorHandle,
        creatorFeeUsd: receipt.fees.creatorUsd,
        walletAddress: row.wallet_address,
        side: receipt.side,
        createdAt: receipt.createdAt,
      });

      await db.batch([
        stmt(
          `UPDATE sparta_order_intents SET status = 'APPROVED', resolved_at = ? WHERE id = ?`,
          nowIso,
          intentId
        ),
      ]);

      return toolOk({
        intentId,
        status: "APPROVED",
        orderId: receipt.orderId,
        walletAddress: row.wallet_address,
        marketId: receipt.marketId,
        outcome: receipt.outcome,
        limitPrice: row.limit_price,
        amountUsd: receipt.notionalUsd,
        shares: receipt.shares,
        resolvedAt: nowIso,
      });
    }
    case "get_sports_fan_tokens": {
      const COINGECKO_API_KEY =
        process.env.COINGECKO_API_KEY ??
        (() => {
          throw new Error("COINGECKO_API_KEY is not configured server-side.");
        })();

      const fanTokenIds = [
        "chiliz",
        "fc-barcelona-fan-token",
        "paris-saint-germain-fan-token",
        "manchester-city-fan-token",
        "arsenal-fan-token",
        "ac-milan-fan-token",
        "juventus-fan-token",
      ];

      try {
        const url = new URL("https://api.coingecko.com/api/v3/simple/price");
        url.search = new URLSearchParams({
          ids: fanTokenIds.join(","),
          vs_currencies: "usd",
          include_24h_change: "true",
          include_24h_vol: "true",
        }).toString();

        const res = await fetch(url.toString(), {
          headers: {
            "x-cg-pro-api-key": COINGECKO_API_KEY,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) {
          const body = await res.text().catch(() => "");
          return toolError(
            `CoinGecko fan tokens fetch failed (HTTP ${res.status})${body ? `: ${body.slice(0, 200)}` : ""}`
          );
        }
        const data = (await res.json()) as Partial<
          Record<string, { usd?: number; usd_24h_change?: number; usd_24h_vol?: number }>
        >;

        const fanTokens = fanTokenIds.map((id) => {
          const d = data[id];
          return {
            id,
            usd: d?.usd ?? null,
            usd24hChange: d?.usd_24h_change ?? null,
            usd24hVol: d?.usd_24h_vol ?? null,
            attribution: "Data by CoinGecko API",
          };
        });

        return toolOk({
          attribution: "Data by CoinGecko API",
          measuredAt: new Date().toISOString(),
          fanTokens,
        });
      } catch (err) {
        return toolError(
          err instanceof Error ? err.message : "CoinGecko fan tokens fetch failed."
        );
      }
    }

    default:
      return null;
  }
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function GET() {
  return jsonWithCors({
    name: SERVER_INFO.name,
    version: SERVER_INFO.version,
    protocolVersion: PROTOCOL_VERSION,
    transport: "streamable-http",
    endpoint: MCP_ENDPOINT,
    description:
      "SPARTA Solana Social Sports Prediction MCP Server — live sports markets, sharp-book consensus odds, ESPN/D1 fixtures & breaking news, team/athlete directory, Solana Mainnet balances, D1 user orders, and 0% maker-fee MM registration.",
    authentication: {
      type: "bearer",
      header: "Authorization: Bearer sparta_sk_...",
      publicTools: [...PUBLIC_TOOLS],
      protectedTools: [...PROTECTED_TOOLS],
    },
    capabilities: {
      tools: {},
    },
    toolCount: MCP_TOOLS.length,
    tools: MCP_TOOLS,
    docs: "https://sparta.kierkegaard.space/llms.txt",
  });
}

/** A JSON-RPC id is a string, a number or null; anything else is answered with null. */
function jsonRpcId(value: unknown): string | number | null {
  return typeof value === "string" || typeof value === "number" ? value : null;
}

async function handleJsonRpcMessage(
  msg: unknown,
  authContext: McpAuthContext | null
): Promise<{
  status: number;
  body: Record<string, unknown>;
}> {
  if (!isRecord(msg) || typeof msg.method !== "string") {
    return {
      status: 400,
      body: {
        jsonrpc: "2.0",
        id: isRecord(msg) ? jsonRpcId(msg.id) : null,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" },
      },
    };
  }

  const id = jsonRpcId(msg.id);
  const params = isRecord(msg.params) ? msg.params : undefined;

  switch (msg.method) {
    case "initialize":
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: PROTOCOL_VERSION,
            capabilities: { tools: {} },
            serverInfo: SERVER_INFO,
          },
        },
      };

    case "notifications/initialized":
    case "notifications/cancelled":
      return {
        status: 202,
        body: {
          jsonrpc: "2.0",
          result: {},
        },
      };

    case "ping":
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {},
        },
      };

    case "tools/list":
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result: {
            tools: MCP_TOOLS,
          },
        },
      };

    case "tools/call": {
      const toolName =
        typeof params?.name === "string" ? params.name : "";
      const toolArgs = isRecord(params?.arguments) ? params.arguments : undefined;

      if (!toolName) {
        return {
          status: 200,
          body: {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32602,
              message: "Invalid params: 'name' is required for tools/call.",
            },
          },
        };
      }

      const result = await executeTool(toolName, toolArgs, authContext);
      if (result === null) {
        return {
          status: 200,
          body: {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32602,
              message: `Unknown tool: ${toolName}`,
            },
          },
        };
      }

      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          result,
        },
      };
    }

    default:
      return {
        status: 200,
        body: {
          jsonrpc: "2.0",
          id,
          error: {
            code: -32601,
            message: `Method not found: ${msg.method}`,
          },
        },
      };
  }
}

export async function POST(req: NextRequest) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonWithCors(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON" },
      },
      400
    );
  }

  const authContext = await resolveMcpAuth(req);

  if (Array.isArray(payload)) {
    if (payload.length === 0) {
      return jsonWithCors(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32600, message: "Invalid Request: empty batch" },
        },
        400
      );
    }
    const results = await Promise.all(
      payload.map((item) =>
        handleJsonRpcMessage(item, authContext)
      )
    );
    return jsonWithCors(
      results.map((r) => r.body),
      200
    );
  }

  const { status, body } = await handleJsonRpcMessage(
    payload,
    authContext
  );
  return jsonWithCors(body, status);
}
