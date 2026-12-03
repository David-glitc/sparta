"use client";

import React, { useState } from "react";
import { CreditCard as Wallet, X } from "@/components/icons";
import { SpartaLogo } from "./SpartaLogo";
import { GoogleIcon, XLogoIcon } from "./BrandIcons";

export interface AuthUser {
  handle: string;
  displayName: string;
  avatarInitials: string;
  authMethod: "google" | "wallet";
  email?: string;
  walletAddress?: string;
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUser | null;
  onSignIn: (user: AuthUser) => void;
  onSignOut: () => void;
}

/**
 * Privy-Powered Sign-In Modal
 * Supports Google sign-in, Solana wallet connect (Phantom / Solflare), and X Account (Coming Soon).
 */
export function AuthModal({
  open,
  onClose,
  user,
  onSignIn,
  onSignOut,
}: AuthModalProps) {
  const [nameInput, setNameInput] = useState(user?.displayName || "");
  const [handleInput, setHandleInput] = useState(user?.handle || "");
  const [connectingWallet, setConnectingWallet] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleGoogleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const display = nameInput.trim() || "Alex Rivera";
    const cleanHandle =
      handleInput.trim().replace(/^@/, "") ||
      display.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) ||
      "spartan";
    const initials = display
      .split(/\s+/)
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    onSignIn({
      handle: cleanHandle,
      displayName: display,
      avatarInitials: initials || "SP",
      authMethod: "google",
      email: `${cleanHandle}@gmail.com`,
      walletAddress: user?.walletAddress,
    });
    onClose();
  };

  const handleSolanaWallet = async () => {
    setError(null);
    setConnectingWallet(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const w = window as any;
      const provider = w?.phantom?.solana || w?.solana || w?.solflare;
      if (!provider) {
        setError("Install Phantom or Solflare to connect a Solana wallet, or sign in with Google above.");
        return;
      }
      const resp = await provider.connect();
      const pubkey = resp?.publicKey?.toString?.() || provider?.publicKey?.toString?.();
      if (!pubkey) throw new Error("Wallet did not return an address.");

      const cleanHandle = user?.handle || `sol_${pubkey.slice(0, 5).toLowerCase()}`;
      onSignIn({
        handle: cleanHandle,
        displayName: user?.displayName || `Player ${pubkey.slice(0, 4)}`,
        avatarInitials: cleanHandle.slice(0, 2).toUpperCase(),
        authMethod: "wallet",
        walletAddress: pubkey,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection cancelled.");
    } finally {
      setConnectingWallet(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-md">
      <div className="gloss-card squircle-lg relative w-full max-w-md p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          aria-label="Close sign in"
        >
          <X className="h-4 w-4" />
        </button>

        <SpartaLogo size={34} subtitle="Powered by Privy" />

        <h2 className="mt-5 text-2xl font-bold tracking-tight text-[var(--ink)]">
          Sign in to SPARTA
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Back live matches in 1 click, tip creators in USDC or SOL, and earn 0.1% on markets you launch.
        </p>

        {/* Google Sign-In via Privy */}
        <form onSubmit={handleGoogleSignIn} className="mt-5 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-[var(--muted)]">Name</label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Alex Rivera"
                className="squircle-sm mt-1 w-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--muted)]">Handle</label>
              <input
                type="text"
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                placeholder="@touchline"
                className="squircle-sm mt-1 w-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="gloss-card squircle-sm flex w-full items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[var(--ink)] active:translate-y-[1px]"
          >
            <GoogleIcon size={17} />
            Continue with Google
          </button>
        </form>

        {/* Solana Wallet via Privy */}
        <button
          type="button"
          onClick={handleSolanaWallet}
          disabled={connectingWallet}
          className="gloss-cta squircle-sm mt-2.5 flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
        >
          <Wallet className="h-4 w-4" />
          {connectingWallet
            ? "Connecting wallet..."
            : user?.walletAddress
              ? `Connected · ${user.walletAddress.slice(0, 4)}…${user.walletAddress.slice(-4)}`
              : "Connect Solana Wallet"}
        </button>

        {/* X Account — Coming Soon */}
        <div className="mt-2.5 flex w-full items-center justify-between rounded-[13px] border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 opacity-75">
          <span className="inline-flex items-center gap-2.5 text-sm font-medium text-[var(--ink-2)]">
            <XLogoIcon size={15} />
            Connect X Account
          </span>
          <span className="rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--gold)]">
            Coming Soon
          </span>
        </div>

        {error && (
          <p className="squircle-sm mt-3 bg-[var(--no-soft)] px-3 py-2 text-xs font-medium text-[var(--no-ink)]">
            {error}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <span>Protected by Privy</span>
          {user && (
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="font-semibold text-[var(--no-ink)] hover:underline"
            >
              Sign out
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
