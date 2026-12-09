"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, RefreshCw, Shield, X } from "@/components/icons";
import { SolIcon, UsdcIcon } from "./BrandIcons";
import { playClickSound, playFillSound } from "@/lib/sound";
import { copyText } from "@/lib/clipboard";
import { ownApiBody } from "@/lib/json-guards";
import type { FaucetResponse, WalletResponse } from "@/lib/api-responses";

interface DepositModalProps {
  open: boolean;
  onClose: () => void;
  walletAddress?: string;
  onOpenAuth?: () => void;
  onBalanceSynced?: (usdc: number, sol: number) => void;
}

export function DepositModal({
  open,
  onClose,
  walletAddress,
  onOpenAuth,
  onBalanceSynced,
}: DepositModalProps) {
  const [usdc, setUsdc] = useState<number | null>(null);
  const [sol, setSol] = useState<number | null>(null);
  const [recentSigs, setRecentSigs] = useState<
    Array<{ signature: string; blockTime: number | null }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [faucetStatus, setFaucetStatus] = useState<{
    claimed: boolean;
    betaUsdcBalance: number;
    solDripped: number;
    devnetTxSig?: string | null;
    note?: string;
  } | null>(null);

  useEffect(() => {
    if (!open || !walletAddress) return;
    fetch(`/api/devnet/faucet?wallet=${encodeURIComponent(walletAddress)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const d = ownApiBody<FaucetResponse>(json);
        if (d.ok && d.claimed) {
          setFaucetStatus({
            claimed: true,
            betaUsdcBalance: d.betaUsdcBalance || 1000,
            solDripped: d.solDripped || 0.2,
            devnetTxSig: d.devnetTxSig ?? null,
          });
        }
      })
      .catch(() => {});
  }, [open, walletAddress]);

  const claimDevnetFaucet = async () => {
    if (!walletAddress) return;
    setFaucetLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/devnet/faucet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress }),
      });
      const data = ownApiBody<FaucetResponse>(await res.json());
      if (!res.ok) throw new Error(data.error || "Faucet claim failed");
      playFillSound();
      const nextUsdc = (usdc ?? 0) + (data.betaUsdcBalance || 0);
      setFaucetStatus({
        claimed: true,
        betaUsdcBalance: data.betaUsdcBalance || 1000,
        solDripped: data.solDripped || 0.2,
        devnetTxSig: data.devnetTxSig ?? null,
        note: data.note,
      });
      onBalanceSynced?.(nextUsdc, (sol ?? 0) + (data.solDripped || 0.2));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not claim starter funds.");
    } finally {
      setFaucetLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !walletAddress) {
      setQrDataUrl(null);
      return;
    }
    let alive = true;
    QRCode.toDataURL(walletAddress, {
      width: 180,
      margin: 1,
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl(null);
      });
    return () => {
      alive = false;
    };
  }, [open, walletAddress]);

  const refreshBalance = useCallback(async () => {
    if (!walletAddress) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/solana?address=${encodeURIComponent(walletAddress)}`
      );
      const data = ownApiBody<WalletResponse>(await res.json());
      if (!res.ok || !data.ok || !data.wallet) {
        throw new Error(data.error || "Could not read Solana Devnet balance");
      }
      const { wallet } = data;
      setUsdc(wallet.usdcBalance);
      setSol(wallet.solBalance);
      setRecentSigs(wallet.recentSignatures);
      onBalanceSynced?.(wallet.usdcBalance, wallet.solBalance);
    } catch (e) {
      setError(e instanceof Error ? e.message : "RPC sync failed");
    } finally {
      setLoading(false);
    }
  }, [walletAddress, onBalanceSynced]);

  useEffect(() => {
    if (open && walletAddress) {
      void refreshBalance();
    }
  }, [open, walletAddress, refreshBalance]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
      <div className="relative max-h-[92dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          aria-label="Close deposit"
        >
          <X className="h-4 w-4" />
        </button>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yes-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--yes-ink)]">
              <Shield className="h-3 w-3" /> Solana Devnet · SPARTA USDC
            </span>
            {/* Network Toggle (Devnet active; Mainnet disabled for now) */}
            <div
              role="group"
              aria-label="Solana network"
              className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-0.5 text-[11px] font-bold"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yes-soft)] px-2.5 py-0.5 text-[var(--yes-ink)]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Devnet
              </span>
              <button
                type="button"
                disabled
                title="Mainnet launches after Devnet beta"
                className="cursor-not-allowed rounded-full px-2.5 py-0.5 text-[var(--muted)] opacity-55"
              >
                Mainnet <span className="text-[9px] uppercase">Soon</span>
              </button>
            </div>
          </div>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-[var(--ink)]">
            Fund Your SPARTA Wallet
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Claim free Devnet Starter Funds or send Devnet SOL/USDC directly to your SPARTA wallet.
          </p>
        </div>

        {!walletAddress ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-5 text-center">
            <p className="text-xs font-bold text-[var(--ink)]">
              Sign in to create your Solana wallet
            </p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">
              Google, X, Email, or Phantom/Solflare — instant Solana deposit address.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth?.();
              }}
              className="gloss-cta mt-4 rounded-xl px-5 py-2.5 text-xs font-extrabold"
            >
              Sign In &amp; Get Deposit Address
            </button>
          </div>
        ) : (
          <>
            {/* Live On-Chain Balances */}
            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--muted)]">
                  <UsdcIcon size={14} /> Devnet USDC
                </div>
                <div className="mt-1 text-xl font-extrabold text-[var(--ink)]">
                  ${usdc !== null ? usdc.toLocaleString("en-US", { minimumFractionDigits: 2 }) : "—"}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--muted)]">
                  <SolIcon size={14} /> Devnet SOL
                </div>
                <div className="mt-1 text-xl font-extrabold text-[var(--ink)]">
                  {sol !== null ? `${sol.toFixed(4)} SOL` : "—"}
                </div>
                <span className="text-[9px] text-[var(--muted)] block mt-0.5">
                  Data by CoinGecko API
                </span>
              </div>
            </div>

            {/* Scannable QR Code + Deposit Address */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
              {qrDataUrl && (
                <div className="mb-3 flex flex-col items-center">
                  <div className="rounded-2xl border border-[var(--border)] bg-white p-2.5 shadow-xs">
                    <img
                      src={qrDataUrl}
                      alt="Solana Devnet wallet QR code"
                      width={168}
                      height={168}
                      className="h-[168px] w-[168px] rounded-lg"
                    />
                  </div>
                  <span className="mt-1.5 text-[11px] font-semibold text-[var(--muted)]">
                    Scan with Phantom, Coinbase, or Binance mobile
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] font-extrabold text-[var(--muted)]">
                <span>Your Solana Deposit Address</span>
                <span className="text-[var(--yes-ink)]">SPL USDC / SOL</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <code className="truncate font-mono text-xs font-bold text-[var(--ink)]">
                  {walletAddress}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void copyText(walletAddress).then((ok) => {
                      if (!ok) return;
                      playClickSound();
                      setCopied(true);
                      setTimeout(() => { setCopied(false); }, 1800);
                    });
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 py-1 text-[11px] font-extrabold text-white"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            {/* Refresh Live Balance */}
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                playFillSound();
                void refreshBalance();
              }}
              className="gloss-cta flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Syncing Solana Devnet..." : "Refresh Devnet Balance"}
            </button>

            {/* Starter Funds */}
            <div className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/5 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
                    Starter Funds · 0.2 SOL + $1,000 Beta USDC (1× per account)
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--ink-2)]">
                    Claim 0.2 SOL + $1,000 Beta USDC once to create &amp; trade SPARTA markets.
                  </p>
                </div>
              </div>
              {faucetStatus?.claimed ? (
                <div className="mt-3 space-y-1 rounded-xl bg-[var(--yes-soft)] px-3.5 py-2.5 text-[11px] font-semibold text-[var(--yes-ink)]">
                  <div>
                    Claimed: +{faucetStatus.solDripped} SOL &amp; +$
                    {faucetStatus.betaUsdcBalance.toLocaleString()} Beta USDC
                  </div>
                  {faucetStatus.devnetTxSig && (
                    <a
                      href={`https://solscan.io/tx/${faucetStatus.devnetTxSig}?cluster=devnet`}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate font-mono underline"
                    >
                      View Transaction on Solscan ↗
                    </a>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={faucetLoading}
                  onClick={() => void claimDevnetFaucet()}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
                >
                  {faucetLoading ? "Sending Starter Funds..." : "Starter Funds · 0.2 SOL + $1,000 Beta USDC (1× per account)"}
                </button>
              )}
            </div>

            {error && (
              <p className="rounded-xl bg-[var(--no-soft)] px-3 py-2 text-xs font-semibold text-[var(--no-ink)]">
                {error}
              </p>
            )}

            {/* Recent Mainnet Transactions */}
            {recentSigs.length > 0 && (
              <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                  Recent On-Chain Deposits / Txs
                </div>
                {recentSigs.slice(0, 3).map((tx) => (
                  <a
                    key={tx.signature}
                    href={`https://solscan.io/tx/${tx.signature}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 font-mono text-[11px] font-bold text-[var(--ink-2)] hover:border-[var(--accent)]"
                  >
                    <span>
                      {tx.signature.slice(0, 10)}…{tx.signature.slice(-8)}
                    </span>
                    <span className="text-[var(--accent)]">Solscan ↗</span>
                  </a>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
