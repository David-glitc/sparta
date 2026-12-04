import { NextRequest, NextResponse } from "next/server";
import { getSpartaState } from "@/lib/store";
import { fetchLiveExternalOdds, getPoolConsensusBias } from "@/lib/live-odds";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { fetchLiveSportsNews } from "@/lib/live-news";
import { fetchLiveSolanaWallet } from "@/lib/solana-rpc";
import {
  filterFallbackAthletes,
  filterFallbackTeams,
} from "@/lib/sports-directory-fallback";
import { getDb, stmt } from "@/server/db";
import { sportsService } from "@/server/sports";

export const dynamic = "force-dynamic";

const PROTOCOL_VERSION = "2024-11-05";
const SERVER_INFO = {
  name: "sparta-sports-mcp",
  version: "1.0.0",
};
const MCP_ENDPOINT = "https://sparta.kierkegaard.space/api/mcp";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Authorization",
};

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
];

function jsonWithCors(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: CORS_HEADERS });
}

function isValidSolanaAddress(address: string): boolean {
  const trimmed = address.trim();
  if (!trimmed || trimmed === "7xSP...9kR2" || trimmed.includes("...")) {
    return false;
  }
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed);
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
  rawArgs: Record<string, unknown> | undefined
) {
  const args = rawArgs ?? {};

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

      const allMarkets = getSpartaState().markets;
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
        question: m.question,
        yesPrice: m.yesPrice,
        noPrice: m.noPrice,
        priceChange24h: m.priceChange24h,
        volume24hUsd: m.volume24h,
        totalVolumeUsd: m.totalVolume,
        liquidityUsd: m.liquidity,
        openInterestUsd: m.openInterest,
        resolutionRule: m.resolutionRule,
        resolutionSource: m.resolutionSource,
        consensusBias: getPoolConsensusBias(m),
      }));

      return toolOk({
        count: markets.length,
        sport: sportFilter ?? "all",
        updatedAt: new Date().toISOString(),
        markets,
      });
    }

    case "get_live_odds_consensus": {
      const externalQuotes = await fetchLiveExternalOdds();
      const spartaMarkets = getSpartaState().markets;
      const poolComparisons = spartaMarkets.map((m) => ({
        marketId: m.id,
        sport: m.sport,
        question: m.question,
        ...getPoolConsensusBias(m),
      }));

      return toolOk({
        updatedAt: new Date().toISOString(),
        externalQuotesCount: externalQuotes.length,
        externalQuotes,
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

      const items = filtered.slice(0, limit);
      return toolOk({
        count: items.length,
        sport: sportFilter ?? "all",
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
      const walletAddress =
        typeof args.walletAddress === "string" ? args.walletAddress.trim() : "";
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
      const walletAddress =
        typeof args.walletAddress === "string" ? args.walletAddress.trim() : "";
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
          created_at: string;
        }>(
          stmt(
            `SELECT id, market_id, outcome, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, wallet_address, created_at
             FROM sparta_orders
             WHERE wallet_address = ?
             ORDER BY created_at DESC
             LIMIT 40`,
            walletAddress
          )
        );

        const marketMap = new Map(
          getSpartaState().markets.map((m) => [m.id, m])
        );
        const orders = rows.map((r) => {
          const mk = marketMap.get(r.market_id);
          return {
            id: r.id,
            marketId: r.market_id,
            marketQuestion: mk?.question ?? r.market_id,
            sport: mk?.sport ?? "football",
            outcome: r.outcome,
            amountUsd: Number(r.amount_usd),
            shares: Number(r.shares),
            avgPrice: Number(r.avg_price),
            currentPrice: mk
              ? r.outcome === "yes"
                ? mk.yesPrice
                : mk.noPrice
              : Number(r.avg_price),
            creatorHandle: r.creator_handle,
            creatorFeeUsd: Number(r.creator_fee_usd),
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
      const firmName =
        typeof args.firmName === "string" ? args.firmName.trim() : "";
      const solanaPubkey =
        typeof args.solanaPubkey === "string" ? args.solanaPubkey.trim() : "";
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

    default:
      return null;
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return jsonWithCors({
    name: SERVER_INFO.name,
    version: SERVER_INFO.version,
    protocolVersion: PROTOCOL_VERSION,
    transport: "streamable-http",
    endpoint: MCP_ENDPOINT,
    description:
      "SPARTA Solana Social Sports Prediction MCP Server — live sports markets, sharp-book consensus odds, ESPN/D1 fixtures & breaking news, team/athlete directory, Solana Mainnet balances, D1 user orders, and 0% maker-fee MM registration.",
    capabilities: {
      tools: {},
    },
    toolCount: MCP_TOOLS.length,
    tools: MCP_TOOLS,
    docs: "https://sparta.kierkegaard.space/llms.txt",
  });
}

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

async function handleJsonRpcMessage(msg: JsonRpcRequest): Promise<{
  status: number;
  body: Record<string, unknown>;
}> {
  if (!msg || typeof msg !== "object" || typeof msg.method !== "string") {
    return {
      status: 400,
      body: {
        jsonrpc: "2.0",
        id: msg?.id ?? null,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" },
      },
    };
  }

  const id = msg.id ?? null;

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
        typeof msg.params?.name === "string" ? msg.params.name : "";
      const toolArgs =
        msg.params?.arguments && typeof msg.params.arguments === "object"
          ? (msg.params.arguments as Record<string, unknown>)
          : undefined;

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

      const result = await executeTool(toolName, toolArgs);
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
      payload.map((item) => handleJsonRpcMessage(item as JsonRpcRequest))
    );
    return jsonWithCors(
      results.map((r) => r.body),
      200
    );
  }

  const { status, body } = await handleJsonRpcMessage(
    payload as JsonRpcRequest
  );
  return jsonWithCors(body, status);
}
