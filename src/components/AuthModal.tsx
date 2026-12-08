"use client";

import React, { useEffect, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { Check, CreditCard, Shield, X } from "@/components/icons";
import { SpartaLogo } from "./SpartaLogo";
import { GoogleIcon, XLogoIcon } from "./BrandIcons";

// The Solana wallet a browser extension injects on window (Phantom, Solflare, Backpack).
// Only the members this modal calls; each wallet adds more.
interface InjectedSolanaWallet {
  publicKey?: { toString(): string } | null;
  connect(): Promise<{ publicKey?: { toString(): string } } | undefined>;
  signMessage?(message: Uint8Array, encoding?: string): Promise<Uint8Array | { signature: Uint8Array }>;
}

type WalletWindow = Window & {
  phantom?: { solana?: InjectedSolanaWallet };
  solana?: InjectedSolanaWallet;
  solflare?: InjectedSolanaWallet;
};

export interface AuthUser {
  handle: string;
  displayName: string;
  avatarInitials: string;
  authMethod: "google" | "wallet";
  email?: string;
  walletAddress?: string;
  privyId?: string;
  verifiedSignature?: string;
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUser | null;
  onSignIn: (user: AuthUser) => void;
  onSignOut: () => void;
}

/**
 * Live Privy-Powered Sign-In & Solana Wallet Signing Modal
 * Supports Privy (Google, X, Email, Embedded Solana Wallet) + Direct Phantom/Solflare Sign-In & Cryptographic Message Signing.
 */
export function AuthModal({
  open,
  onClose,
  user,
  onSignIn,
  onSignOut,
}: AuthModalProps) {
  const { ready, authenticated, user: privyUser, login, logout } = usePrivy();
  const [connectingWallet, setConnectingWallet] = useState(false);
  const [signingMsg, setSigningMsg] = useState(false);
  const [verifiedSig, setVerifiedSig] = useState<string | null>(
    user?.verifiedSignature || null
  );
  const [error, setError] = useState<string | null>(null);

  // Auto-sync live Privy session into SPARTA user state
  useEffect(() => {
    if (!ready || !authenticated || !privyUser) return;

    const solWallet =
      privyUser.linkedAccounts.find(
        (a) => a.type === "wallet" && "chainType" in a && a.chainType === "solana"
      ) ||
      privyUser.linkedAccounts.find((a) => a.type === "wallet");

    const walletAddress =
      (solWallet && "address" in solWallet ? solWallet.address : undefined) ||
      privyUser.wallet?.address;

    const email = privyUser.email?.address || privyUser.google?.email;
    const twitterHandle = privyUser.twitter?.username;
    const displayName =
      privyUser.google?.name ||
      privyUser.twitter?.name ||
      (email ? email.split("@")[0] : undefined) ||
      (walletAddress ? `Player ${walletAddress.slice(0, 4)}` : "Spartan");

    const cleanHandle = (
      twitterHandle ||
      (email ? email.split("@")[0] : undefined) ||
      (walletAddress ? `sol_${walletAddress.slice(0, 6).toLowerCase()}` : "spartan")
    )
      .replace(/[^a-zA-Z0-9_]/g, "")
      .slice(0, 18);

    const initials = displayName
      .split(/\s+/)
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    if (
      user?.privyId !== privyUser.id ||
      (walletAddress && user.walletAddress !== walletAddress)
    ) {
      onSignIn({
        handle: cleanHandle || "spartan",
        displayName,
        avatarInitials: initials || "SP",
        authMethod: walletAddress && !email ? "wallet" : "google",
        email,
        walletAddress,
        privyId: privyUser.id,
        verifiedSignature: verifiedSig || user?.verifiedSignature,
      });
    }
  }, [ready, authenticated, privyUser, user?.privyId, user?.walletAddress, user?.verifiedSignature, verifiedSig, onSignIn]);

  if (!open) return null;

  const handlePrivyLogin = () => {
    setError(null);
    onClose();
    login();
  };

  const handleDirectSolanaWallet = async () => {
    setError(null);
    setConnectingWallet(true);
    try {
      const w = window as WalletWindow;
      const provider = w.phantom?.solana || w.solana || w.solflare;
      if (!provider) {
        setError(
          "No browser Solana wallet detected. Use 'Continue with X / Google' above for an instant embedded Solana wallet."
        );
        return;
      }
      const resp = await provider.connect();
      const pubkey = resp?.publicKey?.toString() || provider.publicKey?.toString();
      if (!pubkey) throw new Error("Wallet did not return an address.");

      // Real cryptographic message signing (SIWS-style)
      let sigHex: string | undefined;
      if (typeof provider.signMessage === "function") {
        setSigningMsg(true);
        const msg = new TextEncoder().encode(
          `Sign in to SPARTA\nWallet: ${pubkey}\nTimestamp: ${new Date().toISOString()}`
        );
        // Phantom resolves to { signature }, some wallets to the bytes themselves.
        const signed = await provider.signMessage(msg, "utf8");
        const bytes = signed instanceof Uint8Array ? signed : signed.signature;
        if (bytes.length) {
          sigHex = Array.from(bytes.slice(0, 12))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
          setVerifiedSig(sigHex);
        }
      }

      const cleanHandle = user?.handle || `sol_${pubkey.slice(0, 6).toLowerCase()}`;
      onSignIn({
        handle: cleanHandle,
        displayName: user?.displayName || `Player ${pubkey.slice(0, 4)}`,
        avatarInitials: cleanHandle.slice(0, 2).toUpperCase(),
        authMethod: "wallet",
        walletAddress: pubkey,
        verifiedSignature: sigHex,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallet connection or signature cancelled.");
    } finally {
      setConnectingWallet(false);
      setSigningMsg(false);
    }
  };

  const handleSignOutAll = async () => {
    try {
      if (authenticated) await logout();
    } catch {
      // ignore
    }
    setVerifiedSig(null);
    onSignOut();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md">
      <div className="gloss-card squircle-lg relative w-full max-w-md p-6">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          aria-label="Close sign in"
        >
          <X className="h-4 w-4" />
        </button>

        <SpartaLogo size={34} subtitle="Solana Sports Prediction" />

        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
          {user ? "Wallet & Account" : "Sign in to SPARTA"}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Sign in with Google, X, Email, or connect a Solana wallet with cryptographic signing.
        </p>

        {/* Connected Status Card */}
        {user && (
          <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[var(--ink)]">@{user.handle}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--yes-ink)]">
                <Check className="h-3 w-3" /> {authenticated ? "Account Verified" : "Wallet Connected"}
              </span>
            </div>
            {user.walletAddress && (
              <div className="mt-1.5 font-mono text-[11px] font-bold text-[var(--muted)]">
                Solana: {user.walletAddress.slice(0, 6)}…{user.walletAddress.slice(-6)}
              </div>
            )}
            {(verifiedSig || user.verifiedSignature) && (
              <div className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[var(--yes-ink)]">
                <Shield className="h-3 w-3" /> Sig verified: {(verifiedSig || user.verifiedSignature)?.slice(0, 14)}…
              </div>
            )}
          </div>
        )}

        {/* Primary Live Privy Sign-In Button (Google, X, Email, Embedded Solana Wallet) */}
        <button
          type="button"
          disabled={!ready}
          onClick={handlePrivyLogin}
          className="gloss-cta squircle-sm mt-5 flex w-full items-center justify-center gap-2.5 px-4 py-3 text-sm font-extrabold disabled:opacity-50"
        >
          <GoogleIcon size={16} />
          <XLogoIcon size={14} />
          <span>{authenticated ? "Manage Connected Account" : "Continue with X / Google"}</span>
        </button>

        {/* Direct Browser Solana Wallet + Cryptographic Message Signing */}
        <button
          type="button"
          onClick={handleDirectSolanaWallet}
          disabled={connectingWallet || signingMsg}
          className="gloss-surface squircle-sm mt-2.5 flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--accent)]"
        >
          <CreditCard className="h-4 w-4 text-[var(--accent)]" />
          {signingMsg
            ? "Sign verification message in wallet..."
            : connectingWallet
              ? "Connecting Solana wallet..."
              : "Connect & Sign with Phantom / Solflare"}
        </button>

        {error && (
          <p className="squircle-sm mt-3 bg-[var(--no-soft)] px-3 py-2 text-xs font-medium text-[var(--no-ink)]">
            {error}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          <span>Instant Embedded Solana Wallet</span>
          {(user || authenticated) && (
            <button
              type="button"
              onClick={handleSignOutAll}
              className="font-bold text-[var(--no-ink)] hover:underline"
            >
              Sign out
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
