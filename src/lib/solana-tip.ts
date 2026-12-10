/**
 * Live on-chain tips on Solana Devnet.
 *
 * One atomic transaction per tip: SPL transfer of SPARTA Devnet USDC (or a native SOL transfer)
 * straight from the tipper to the recipient, plus an SPL Memo so every tip is auditable on Solscan.
 */
import {
  Connection,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  type PublicKey,
  type TransactionInstruction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { SPARTA_DEVNET_USDC_MINT } from "./pm-amm-solana";
import { buildMemoIx, solanaRpcUrl } from "./solana-tx";

const USDC_DECIMALS = 6;

export type TipToken = "USDC" | "SOL";

export interface TipTransactionInput {
  from: PublicKey;
  to: PublicKey;
  amount: number;
  token: TipToken;
  toHandle: string;
}

/** Convert a human amount into base units, rejecting non-positive or non-finite values. */
export function tipBaseUnits(amount: number, token: TipToken): bigint {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Tip amount must be positive.");
  const scale = token === "SOL" ? LAMPORTS_PER_SOL : 10 ** USDC_DECIMALS;
  const units = BigInt(Math.round(amount * scale));
  if (units <= BigInt(0)) throw new Error("Tip amount is too small.");
  return units;
}

export function tipMemo(toHandle: string, amount: number, token: TipToken): string {
  return `SPARTA_TIP|@${toHandle.replace(/^@/, "")}|${amount}|${token}`.slice(0, 200);
}

/** Build the unsigned tip instructions (no network access) so they can be unit tested. */
export function buildTipInstructions(input: TipTransactionInput): TransactionInstruction[] {
  const units = tipBaseUnits(input.amount, input.token);
  const ixs: TransactionInstruction[] = [];

  if (input.token === "SOL") {
    ixs.push(
      SystemProgram.transfer({
        fromPubkey: input.from,
        toPubkey: input.to,
        lamports: units,
      })
    );
  } else {
    const fromAta = getAssociatedTokenAddressSync(SPARTA_DEVNET_USDC_MINT, input.from);
    const toAta = getAssociatedTokenAddressSync(SPARTA_DEVNET_USDC_MINT, input.to);
    ixs.push(
      createAssociatedTokenAccountIdempotentInstruction(
        input.from,
        toAta,
        input.to,
        SPARTA_DEVNET_USDC_MINT
      ),
      createTransferCheckedInstruction(
        fromAta,
        SPARTA_DEVNET_USDC_MINT,
        toAta,
        input.from,
        units,
        USDC_DECIMALS
      )
    );
  }

  ixs.push(buildMemoIx(tipMemo(input.toHandle, input.amount, input.token), input.from));
  return ixs;
}

export async function buildTipTransaction(input: TipTransactionInput): Promise<Transaction> {
  const connection = new Connection(solanaRpcUrl(), "confirmed");
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  const tx = new Transaction({ feePayer: input.from, blockhash, lastValidBlockHeight });
  tx.add(...buildTipInstructions(input));
  return tx;
}

export function solscanTxUrl(signature: string): string {
  return `https://solscan.io/tx/${signature}?cluster=devnet`;
}
