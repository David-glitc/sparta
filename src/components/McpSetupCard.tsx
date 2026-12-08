"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Key,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Terminal,
  Trash2,
  X,
} from "@/components/icons";
import { playClickSound } from "@/lib/sound";
import { copyText } from "@/lib/clipboard";
import { ownApiBody } from "@/lib/json-guards";

const MCP_URL = "https://sparta.kierkegaard.space/api/mcp";

interface AgentKeyItem {
  id: string;
  label: string;
  keyPrefix: string;
  scopes: string;
  createdAt: string;
  lastUsedAt: string | null;
}

interface PendingIntentItem {
  id: string;
  walletAddress: string;
  marketId: string;
  marketQuestion: string;
  side: string;
  outcome: string;
  limitPrice: number;
  amountUsd: number;
  maxShares: number;
  status: string;
  agentName: string;
  createdAt: string;
  expiresAt: string;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "Never used";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function McpSetupCard({
  walletAddress,
  handle,
}: {
  walletAddress?: string;
  handle?: string;
}) {
  const [keys, setKeys] = useState<AgentKeyItem[]>([]);
  const [pendingIntents, setPendingIntents] = useState<PendingIntentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [resolvingIntentId, setResolvingIntentId] = useState<string | null>(null);
  const [keyLabel, setKeyLabel] = useState("Personal AI Agent");
  const [newApiKey, setNewApiKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadKeysAndIntents = useCallback(async () => {
    if (!walletAddress || walletAddress.length < 32) {
      setKeys([]);
      setPendingIntents([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/mcp/keys?wallet=${encodeURIComponent(walletAddress)}`,
        { cache: "no-store" }
      );
      const data = ownApiBody<{
        ok: boolean;
        keys: AgentKeyItem[];
        pendingIntents: PendingIntentItem[];
        error: string;
      }>(await res.json());
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to load agent keys.");
      } else {
        setKeys(Array.isArray(data.keys) ? data.keys : []);
        setPendingIntents(
          Array.isArray(data.pendingIntents) ? data.pendingIntents : []
        );
      }
    } catch {
      setError("Network error while loading agent keys.");
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    void loadKeysAndIntents();
  }, [loadKeysAndIntents]);

  const handleGenerateKey = async () => {
    if (!walletAddress || walletAddress.length < 32) return;
    playClickSound();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/mcp/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          walletAddress,
          handle: handle || `trader_${walletAddress.slice(0, 6).toLowerCase()}`,
          label: keyLabel.trim() || "Personal AI Agent",
        }),
      });
      const data = ownApiBody<{
        ok: boolean;
        apiKey: string;
        key: AgentKeyItem;
        error: string;
      }>(await res.json());
      if (!res.ok || !data.ok || !data.apiKey) {
        setError(data.error || "Failed to generate agent key.");
      } else {
        setNewApiKey(data.apiKey);
        const { key } = data;
        if (key) {
          setKeys((prev) => [
            { ...key, lastUsedAt: null },
            ...prev.filter((k) => k.id !== key.id),
          ]);
        } else {
          void loadKeysAndIntents();
        }
      }
    } catch {
      setError("Network error while generating agent key.");
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!walletAddress) return;
    playClickSound();
    setRevokingId(id);
    setError(null);
    try {
      const res = await fetch(
        `/api/mcp/keys?id=${encodeURIComponent(id)}&wallet=${encodeURIComponent(walletAddress)}`,
        { method: "DELETE" }
      );
      const data = ownApiBody<{ ok: boolean; error: string }>(await res.json());
      if (!res.ok || !data.ok) {
        setError(data.error || "Failed to revoke key.");
      } else {
        setKeys((prev) => prev.filter((k) => k.id !== id));
      }
    } catch {
      setError("Network error while revoking key.");
    } finally {
      setRevokingId(null);
    }
  };

  const handleResolveIntent = async (
    intentId: string,
    action: "approve_intent" | "reject_intent"
  ) => {
    if (!walletAddress) return;
    playClickSound();
    setResolvingIntentId(intentId);
    setError(null);
    try {
      const res = await fetch("/api/mcp/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          walletAddress,
          intentId,
        }),
      });
      const data = ownApiBody<{ ok: boolean; error: string }>(await res.json());
      if (!res.ok || !data.ok) {
        setError(data.error || "Failed to update order intent.");
      } else {
        setPendingIntents((prev) => prev.filter((item) => item.id !== intentId));
      }
    } catch {
      setError("Network error while updating order intent.");
    } finally {
      setResolvingIntentId(null);
    }
  };

  const mcpJsonSnippet = useMemo(() => {
    const tokenValue = newApiKey || "sparta_sk_YOUR_SCOPED_AGENT_KEY";
    return JSON.stringify(
      {
        mcpServers: {
          "sparta-sports": {
            url: MCP_URL,
            headers: {
              Authorization: `Bearer ${tokenValue}`,
            },
          },
        },
      },
      null,
      2
    );
  }, [newApiKey]);

  const hasWallet = Boolean(walletAddress && walletAddress.length >= 32);

  return (
    <div className="space-y-4">
      {/* Header & Security Badge */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
            <Terminal className="h-4 w-4 text-[var(--accent)]" />
            AI Agent &amp; MCP Security
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">
            Connect Claude Desktop, Cursor, or any Solana AI agent using cryptographic per-user Bearer keys.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yes-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--yes-ink)]">
          <Shield className="h-3 w-3" /> Bearer Key Auth · Zero Impersonation
        </span>
      </div>

      {error ? (
        <div className="rounded-xl border border-[var(--no)]/30 bg-[var(--no-soft)] px-3 py-2 text-xs font-semibold text-[var(--no-ink)]">
          {error}
        </div>
      ) : null}

      {/* Generate Scoped Agent Key Row */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Key className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={keyLabel}
              onChange={(e) => { setKeyLabel(e.target.value); }}
              maxLength={48}
              disabled={!hasWallet || creating}
              placeholder="Key label (e.g. Claude Desktop)"
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-8 pr-3 text-xs font-semibold text-[var(--ink)] outline-none transition focus:border-[var(--accent)] disabled:opacity-50"
            />
          </div>
          <button
            type="button"
            disabled={!hasWallet || creating}
            onClick={handleGenerateKey}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            {creating ? "Generating…" : "Generate Scoped Agent Key"}
          </button>
        </div>
        {!hasWallet ? (
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            Sign in with your Solana wallet to generate cryptographic keys scoped exclusively to your account.
          </p>
        ) : (
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            Scoped strictly to <span className="font-semibold text-[var(--ink-2)]">@{handle || "your_handle"}</span>{" "}
            (<span className="font-mono tabular-nums">{walletAddress?.slice(0, 6)}…{walletAddress?.slice(-4)}</span>). Stored as SHA-256 hash only.
          </p>
        )}
      </div>

      {/* One-time Secret Callout */}
      {newApiKey ? (
        <div className="space-y-2 rounded-xl border border-[var(--yes)]/40 bg-[var(--yes-soft)] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--yes-ink)]">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              Shown once — copy into your MCP client config now
            </div>
            <button
              type="button"
              onClick={() => { setNewApiKey(null); }}
              aria-label="Dismiss key notice"
              className="rounded-md p-0.5 text-[var(--yes-ink)]/70 hover:bg-black/5 hover:text-[var(--yes-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--yes)]/30 bg-[var(--surface)] px-3 py-2">
            <code className="truncate font-mono text-xs font-bold text-[var(--ink)]">
              {newApiKey}
            </code>
            <button
              type="button"
              onClick={() => {
                void copyText(newApiKey).then((ok) => {
                  if (!ok) return;
                  playClickSound();
                  setCopiedKey(true);
                  setTimeout(() => { setCopiedKey(false); }, 1800);
                });
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--yes)] px-2.5 py-1 text-[11px] font-extrabold text-white"
            >
              {copiedKey ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedKey ? "Copied" : "Copy Key"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Active Keys List */}
      {hasWallet ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Active Agent Keys ({keys.length})
            </span>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                void loadKeysAndIntents();
              }}
              disabled={loading}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)] transition hover:text-[var(--ink)]"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {keys.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] px-3.5 py-3 text-xs text-[var(--muted)]">
              {loading
                ? "Loading active keys…"
                : "No active agent keys yet. Generate one above to authorize protected MCP tools."}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              {keys.map((k) => (
                <div
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-bold text-[var(--ink)]">
                        {k.label}
                      </span>
                      <code className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink-2)]">
                        {k.keyPrefix}••••
                      </code>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--muted)] tabular-nums">
                      <span>Created {formatShortDate(k.createdAt)}</span>
                      <span>
                        Last used: {k.lastUsedAt ? formatShortDate(k.lastUsedAt) : "Never"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={revokingId === k.id}
                    onClick={() => handleRevokeKey(k.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--no)]/30 bg-[var(--no-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--no-ink)] transition hover:bg-[var(--no)] hover:text-white disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" />
                    {revokingId === k.id ? "Revoking…" : "Revoke"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Pending Agent Orders (Human-in-the-Loop Approval) */}
      {pendingIntents.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
            <Clock className="h-3.5 w-3.5" />
            Pending Agent Orders ({pendingIntents.length})
          </div>
          <div className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/30">
            {pendingIntents.map((intent) => (
              <div
                key={intent.id}
                className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="truncate text-xs font-bold text-[var(--ink)]">
                    {intent.marketQuestion}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[var(--ink-2)] tabular-nums">
                    <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 uppercase">
                      {intent.side} {intent.outcome}
                    </span>
                    <span>
                      Limit {Math.round(intent.limitPrice * 100)}¢
                    </span>
                    <span>${intent.amountUsd.toFixed(2)}</span>
                    <span className="text-[var(--muted)]">via {intent.agentName}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={resolvingIntentId === intent.id}
                    onClick={() => handleResolveIntent(intent.id, "approve_intent")}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--yes)] px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={resolvingIntentId === intent.id}
                    onClick={() => handleResolveIntent(intent.id, "reject_intent")}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--no)]/35 bg-[var(--no-soft)] px-3 py-1.5 text-xs font-bold text-[var(--no-ink)] transition hover:bg-[var(--no)] hover:text-white disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Live MCP Endpoint Copy Row */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
        <code className="truncate font-mono text-xs font-semibold text-[var(--ink)]">
          {MCP_URL}
        </code>
        <button
          type="button"
          onClick={() => {
            void copyText(MCP_URL).then((ok) => {
              if (!ok) return;
              playClickSound();
              setCopiedUrl(true);
              setTimeout(() => { setCopiedUrl(false); }, 1800);
            });
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] transition hover:bg-[var(--surface-3)]"
        >
          {copiedUrl ? <Check className="h-3 w-3 text-[var(--yes)]" /> : <Copy className="h-3 w-3" />}
          {copiedUrl ? "Copied" : "Copy URL"}
        </button>
      </div>

      {/* Auto-Updated Claude Desktop / Cursor JSON Config */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-[var(--muted)]">
          <span>Claude Desktop / Cursor / Windsurf Config</span>
          <button
            type="button"
            onClick={() => {
              void copyText(mcpJsonSnippet).then((ok) => {
                if (!ok) return;
                playClickSound();
                setCopiedJson(true);
                setTimeout(() => { setCopiedJson(false); }, 1800);
              });
            }}
            className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline"
          >
            {copiedJson ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copiedJson ? "Copied JSON" : "Copy JSON"}
          </button>
        </div>
        <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-[var(--ink-2)]">
          {mcpJsonSnippet}
        </pre>
      </div>
    </div>
  );
}
