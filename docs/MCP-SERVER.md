# SPARTA MCP Server for AI Agents

SPARTA exposes its live Solana sports prediction backend as a standard **Model Context Protocol (MCP) Streamable HTTP JSON-RPC 2.0** server so any AI agent (Claude Desktop, Cursor, Antigravity, Codex, or autonomous sports research & trading bots) can connect directly with zero custom wrappers.

- **Live MCP Endpoint:** `https://sparta.kierkegaard.space/api/mcp`
- **Discovery Manifest (`GET`):** `GET https://sparta.kierkegaard.space/api/mcp`
- **Server Name:** `sparta-sports-mcp` (`v1.0.0`)
- **Protocol Version:** `2024-11-05`
- **Auth:** None required for read tools & self-serve MM registration; CORS enabled (`*`).

---

## Available Tools (8)

| Tool | Parameters | Description |
| :--- | :--- | :--- |
| `list_markets` | `sport?`: `football \| basketball \| motorsport \| tennis \| esports` | Lists active SPARTA sports markets with YES/NO prices, 24h & total volume, liquidity, resolution rules, and sharp-book consensus bias. |
| `get_live_odds_consensus` | *(none)* | Returns live Polymarket Gamma + sharp-book consensus implied probabilities and edge in bps vs SPARTA pools. |
| `get_live_fixtures` | `sport?`: `football \| basketball \| motorsport \| tennis \| esports` | Returns real-time ESPN and D1 live, upcoming, and recent sports fixtures. |
| `get_sports_news` | `sport?`: string, `limit?`: integer (`1–20`, default `10`) | Returns live ESPN breaking sports news headlines across Football, NBA, Formula 1, Tennis, and UFC. |
| `search_teams_and_athletes` | `query` *(required)* | Searches SPARTA's D1 sports index and curated directory for clubs, teams, and athletes. |
| `get_wallet_balance` | `walletAddress` *(required)* | Queries live Solana Mainnet USDC & SOL balances and recent signatures via rotated Alchemy RPC. |
| `get_user_orders` | `walletAddress` *(required)* | Fetches live D1 order history strictly scoped to that wallet from `sparta_orders`. |
| `register_market_maker` | `firmName`, `solanaPubkey`, `contactEmail` *(all required)* | Registers a Market Maker desk for **0% (0 bps) maker fees** and returns an active `sparta_mm_*` API key. |

---

## Client Configuration Snippets

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "sparta-sports": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://sparta.kierkegaard.space/api/mcp"
      ]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "sparta-sports": {
      "url": "https://sparta.kierkegaard.space/api/mcp"
    }
  }
}
```

### Antigravity (`mcp_config.json`)

```json
{
  "mcpServers": {
    "sparta-sports": {
      "serverUrl": "https://sparta.kierkegaard.space/api/mcp"
    }
  }
}
```

---

## Quick Verification with `curl`

### 1. Discovery Manifest (`GET`)
```bash
curl -s https://sparta.kierkegaard.space/api/mcp | jq .
```

### 2. Initialize (`POST`)
```bash
curl -s -X POST https://sparta.kierkegaard.space/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"curl-client","version":"1.0.0"}}}' | jq .
```

### 3. List Tools (`POST`)
```bash
curl -s -X POST https://sparta.kierkegaard.space/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' | jq .
```

### 4. Call a Tool (`POST`)
```bash
curl -s -X POST https://sparta.kierkegaard.space/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_markets","arguments":{"sport":"football"}}}' | jq .
```
