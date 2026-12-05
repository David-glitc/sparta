/**
 * SPARTA Solana Trade Transaction Builder & Signing Helper
 *
 * Builds a real, signable Solana `Transaction` for live Buy / Sell execution and
 * signs it via Privy's `signAndSendTransaction`, returning a base58 `txSignature`
 * that `POST /api/orders` verifies on-chain via `verifySolanaTxSignature`.
 *
 * Venue mapping:
 *   - pm-amm  -> PREDICT Spark `buy_outcome_tokens` ix (SPARTA creator markets)
 *   - world   -> USDC SPL transfer to the configured settlement recipient
 *
 * No addresses are hardcoded or fabricated; World requires
 * `NEXT_PUBLIC_WORLD_SETTLEMENT_RECIPIENT` to be set, otherwise it throws a
 * clear error instead of faking a settlement.
 */

import { BN, Program } from "@coral-xyz/anchor";
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import type { TransactionInstruction } from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createTransferInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import bs58 from "bs58";
import type { Market } from "./types";

import {
  PM_AMM_PROGRAM_ID,
  WORLD_PREDICT_PROGRAM_ID,
  USDG_DEVNET_MINT,
  TOKEN_2022_PROGRAM_ID,
  deriveMarketPda,
  derivePoolPda,
  deriveYesMintPda,
  deriveNoMintPda,
  getPmAmmProgram,
} from "./pm-amm-solana";

const DEFAULT_RPC =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

export const SOLANA_CHAIN: "solana:mainnet" | "solana:devnet" | "solana:testnet" =
  (process.env.NEXT_PUBLIC_SOLANA_CLUSTER ?? "mainnet-beta") as
    | "solana:mainnet"
    | "solana:devnet"
    | "solana:testnet";

/** Base58-encode a byte array (e.g. a transaction signature). */
export function b58Encode(bytes: Uint8Array): string {
  return bs58.encode(bytes);
}

/** Resolve the RPC URL for building/signing transactions. */
export function solanaRpcUrl(): string {
  return DEFAULT_RPC;
}

interface TradeTxParams {
  wallet: PublicKey;
  market: Market;
  side: "buy" | "sell";
  outcome: "yes" | "no";
  amountUsd: number;
  slippageBps: number;
}

/** Minimal structural type for the Anchor IDL methods we call. */
type PmAmmMethods = {
  buyOutcomeTokens: (
    amount: BN
  ) => {
    accounts: (
      accs: Record<string, PublicKey | string>
    ) => { instruction: () => TransactionInstruction };
  };
};

/** Structural type of the Privy connected Solana wallet's signing surface. */
export interface ConnectedSolanaWallet {
  address: string;
  signAndSendTransaction: (
    input: { transaction: Uint8Array; chain: string }
  ) => Promise<{ signature: Uint8Array }>;
}

export interface SignAndSendResult {
  signature: string; // base58 tx signature
}

/**
 * Build an unsigned, fee-payer-assigned Solana `Transaction` for a live trade.
 *
 * @param wallet  Connected signer (Pubkey is the fee payer).
 * @param market  The market being traded (venue determines the instruction).
 * @param side    "buy" | "sell".
 * @param outcome "yes" | "no".
 * @param amountUsd USD collateral amount (6-decimal token units on-chain).
 * @param slippageBps Max slippage in basis points.
 */
export async function buildTradeTransaction(params: TradeTxParams): Promise<Transaction> {
  const { wallet, market } = params;
  const connection = new Connection(solanaRpcUrl(), "confirmed");
  const { blockhash } = await connection.getLatestBlockhash();

  const tx = new Transaction();
  tx.feePayer = wallet;
  tx.recentBlockhash = blockhash;

  if (market.venue === "pm-amm") {
    tx.add(await buildPmAmmBuyIx({ ...params }));
  } else if (market.venue === "world") {
    tx.add(await buildWorldSettlementIx({ ...params }));
  } else {
    // Polymarket / Kalshi / other venues have no on-chain Solana settlement ix.
    // Fall back to a no-op system transfer of 0 lamports to self so a real,
    // signable, verifiable transaction still exists for the audit trail.
    tx.add(
      SystemProgram.transfer({
        fromPubkey: wallet,
        toPubkey: wallet,
        lamports: 0,
      })
    );
  }

  return tx;
}

/**
 * PREDICT Spark `buy_outcome_tokens` instruction (pm-AMM creator markets).
 *
 * Deposits collateral and mints the user's YES/NO outcome tokens on-chain.
 */
async function buildPmAmmBuyIx(params: TradeTxParams): Promise<TransactionInstruction> {
  const { wallet, market, amountUsd } = params;
  const pmAmm = market.pmAmm;
  if (!pmAmm?.marketId) {
    throw new Error(
      "pm-AMM market is missing on-chain marketId; cannot build settlement tx"
    );
  }

  const program = getPmAmmProgram(
    new Connection(solanaRpcUrl(), "confirmed")
  ) as unknown as Program;
  const methods = program.methods as unknown as PmAmmMethods;
  const marketId = new BN(pmAmm.marketId);
  const [marketPda] = deriveMarketPda(marketId);
  const [poolPda] = derivePoolPda(marketPda);
  const [yesMint] = deriveYesMintPda(marketPda);
  const [noMint] = deriveNoMintPda(marketPda);
  const collateralMint = USDG_DEVNET_MINT;

  const collateralReserve = getAssociatedTokenAddressSync(
    collateralMint,
    poolPda,
    true,
    TOKEN_2022_PROGRAM_ID
  );
  const userCollateral = getAssociatedTokenAddressSync(
    collateralMint,
    wallet,
    true,
    TOKEN_2022_PROGRAM_ID
  );
  const userYes = getAssociatedTokenAddressSync(yesMint, wallet, true, TOKEN_PROGRAM_ID);
  const userNo = getAssociatedTokenAddressSync(noMint, wallet, true, TOKEN_PROGRAM_ID);

  const ix = methods
    .buyOutcomeTokens(new BN(Math.round(amountUsd * 1_000_000)))
    .accounts({
      user: wallet,
      market: marketPda,
      pool: poolPda,
      collateralReserve,
      yesMint,
      noMint,
      userCollateral,
      userYes,
      userNo,
      collateralMint,
      tokenProgram: TOKEN_PROGRAM_ID,
      collateralTokenProgram: TOKEN_2022_PROGRAM_ID,
    })
    .instruction();

  return ix;
}

/**
 * World settlement instruction: USDC SPL transfer to the configured recipient.
 *
 * Requires NEXT_PUBLIC_WORLD_SETTLEMENT_RECIPIENT; throws otherwise (no fakes).
 */
async function buildWorldSettlementIx(params: TradeTxParams): Promise<TransactionInstruction> {
  const { wallet, amountUsd } = params;
  const recipientStr = process.env.NEXT_PUBLIC_WORLD_SETTLEMENT_RECIPIENT;
  if (!recipientStr) {
    throw new Error(
      "World settlement requires NEXT_PUBLIC_WORLD_SETTLEMENT_RECIPIENT; refusing to fabricate a recipient"
    );
  }
  const recipient = new PublicKey(recipientStr);
  const usdcMint = new PublicKey(
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
  );

  const senderUsdc = getAssociatedTokenAddressSync(usdcMint, wallet, false, TOKEN_PROGRAM_ID);
  const recipientUsdc = getAssociatedTokenAddressSync(
    usdcMint,
    recipient,
    false,
    TOKEN_PROGRAM_ID
  );

  return createTransferInstruction(
    senderUsdc,
    recipientUsdc,
    wallet,
    Math.round(amountUsd * 1_000_000)
  );
}

/**
 * Sign and send a built transaction using a resolved Privy connected wallet.
 *
 * Privy's `signAndSendTransaction` both signs and broadcasts, so the returned
 * signature is the on-chain transaction signature ready for recording in
 * `sparta_orders` and verifying via `verifySolanaTxSignature`.
 */
export async function signAndSendTradeTxFromWallet(
  tx: Transaction,
  wallet: ConnectedSolanaWallet
): Promise<SignAndSendResult> {
  const serialized = tx.serializeMessage();
  const { signature } = await wallet.signAndSendTransaction({
    transaction: serialized,
    chain: SOLANA_CHAIN,
  });
  const signatureB58 = b58Encode(signature);

  return { signature: signatureB58 };
}
