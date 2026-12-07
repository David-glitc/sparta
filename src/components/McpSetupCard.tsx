"use client";

import React, { useState } from "react";
import { Check, Copy, Shield, Zap } from "@/components/icons";
import { playClickSound } from "@/lib/sound";

const MCP_URL = "https://sparta.kierkegaard.space/api/mcp";

const MCP_JSON_SNIPPET = `{
  "mcpServers": {
    "sparta-sports": {
      "url": "https://sparta.kierkegaard.space/api/mcp"
    }
  }
}`;

export function McpSetupCard({
  walletAddress,
  handle,
}: {
  walletAddress?: string;
  handle?: string;
}) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  return (
    <div className="space-y-3 border-t border-[var(--border)] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--ink)]">
            <Zap className="h-4 w-4 text-[var(--accent)]" />
            AI Agent &amp; MCP Connector (13 Tools)
          </div>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Connect Claude Desktop, Cursor, or any Solana AI agent to live SPARTA markets, CLOB depth, CoinGecko fan tokens, and 2-step user-approved limit orders.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--yes-ink)]">
          <Shield className="h-3 w-3" /> Prompt-Injection Guarded
        </span>
      </div>

      {/* Live MCP Endpoint Copy Row */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
        <code className="truncate font-mono text-xs font-bold text-[var(--ink)]">{MCP_URL}</code>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(MCP_URL);
            playClickSound();
            setCopiedUrl(true);
            setTimeout(() => setCopiedUrl(false), 1800);
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-extrabold text-white"
        >
          {copiedUrl ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copiedUrl ? "Copied" : "Copy URL"}
        </button>
      </div>

      {/* Ready-to-Paste MCP Config */}
      <div className="relative rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--muted)]">
          <span>Claude Desktop / Cursor / Windsurf Config</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(MCP_JSON_SNIPPET);
              playClickSound();
              setCopiedJson(true);
              setTimeout(() => setCopiedJson(false), 1800);
            }}
            className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline"
          >
            {copiedJson ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copiedJson ? "Copied JSON" : "Copy JSON"}
          </button>
        </div>
        <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-[var(--ink-2)]">
          {MCP_JSON_SNIPPET}
        </pre>
      </div>

      {/* Identity & 2-Step Order Approval Flow */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[11px] leading-relaxed text-[var(--ink-2)]">
        <div className="font-bold text-[var(--ink)]">Identity &amp; Safe Execution Flow</div>
        <ol className="mt-1 list-decimal space-y-0.5 pl-4">
          <li>
            Call <code>register_agent_user</code> with your handle (<code>@{handle || "your_handle"}</code>) and wallet (<code>{walletAddress ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}` : "your Solana address"}</code>).
          </li>
          <li>
            Call <code>get_market_full_context</code> to fetch live prices, CLOB order book, ESPN fixture &amp; sanitized news in one call.
          </li>
          <li>
            Call <code>prepare_limit_order</code> → stages <code>PENDING_APPROVAL</code> → confirm with <code>approve_limit_order</code>.
          </li>
        </ol>
      </div>
    </div>
  );
}
