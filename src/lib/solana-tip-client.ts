/**
 * Client-side tip flow shared by the feed and the post page:
 * resolve recipient wallet → build tx → sign + broadcast on Devnet → record the confirmed tip.
 */
import { PublicKey } from "@solana/web3.js";
import { buildTipTransaction, type TipToken } from "./solana-tip";
import { confirmDevnetTx, serializeUnsignedTx } from "./solana-tx";

export class TipError extends Error {}

export interface ExecuteTipInput {
  fromWallet: string;
  toHandle: string;
  amount: number;
  token: TipToken;
  postId?: string;
  /** Signs and broadcasts the serialized transaction, returning the base58 signature. */
  signAndSend: (serialized: Uint8Array) => Promise<string>;
}

export interface ExecutedTip {
  txSignature: string;
  toWallet: string;
}

async function resolveRecipient(handle: string): Promise<string> {
  const res = await fetch(`/api/tips?handle=${encodeURIComponent(handle)}`);
  const data: unknown = await res.json().catch(() => null);
  const rec = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  if (!res.ok) throw new TipError("Couldn't look up that creator. Try again.");
  if (rec.walletKnown !== true || typeof rec.wallet !== "string") {
    throw new TipError(`@${handle} hasn't made a trade yet, so there's no wallet to tip.`);
  }
  return rec.wallet;
}

export async function executeTip(input: ExecuteTipInput): Promise<ExecutedTip> {
  const toWallet = await resolveRecipient(input.toHandle);
  if (toWallet === input.fromWallet) throw new TipError("You can't tip yourself.");

  const tx = await buildTipTransaction({
    from: new PublicKey(input.fromWallet),
    to: new PublicKey(toWallet),
    amount: input.amount,
    token: input.token,
    toHandle: input.toHandle,
  });
  const txSignature = await input.signAndSend(serializeUnsignedTx(tx));
  await confirmDevnetTx(txSignature);

  const res = await fetch("/api/tips", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      toHandle: input.toHandle,
      amount: input.amount,
      token: input.token,
      txSignature,
      fromWallet: input.fromWallet,
      toWallet,
      postId: input.postId,
    }),
  });
  if (!res.ok) {
    // The money already moved; say so rather than reporting a failure.
    throw new TipError(`Tip sent on-chain (${txSignature.slice(0, 8)}…) but couldn't be recorded.`);
  }
  return { txSignature, toWallet };
}
