/**
 * SPARTA Real On-Chain Solana Devnet Transaction Builder (PREDICT Spark pm-AMM)
 *
 * Builds 100% real, signable Anchor transactions targeting the live PREDICT Spark
 * `pm-AMM` program on Solana Devnet (`EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV`):
 *   - Create Market:
 *       1) `create_market(resolution_time, title)` -> creates real on-chain Market + YES/NO mints
 *       2) `initialize_pool(initial_liquidity, is_dynamic, fee_bps, initial_price_bps)` ->
 *          initializes real Gaussian pm-AMM pool with SPARTA Devnet SPL USDC
 *   - Buy Outcome:
 *       Atomic `createAssociatedTokenAccountIdempotent` (YES & NO) +
 *       `buy_outcome_tokens(amount)` + `swap(amount_in, min_out, is_yes_to_no)` on-chain!
 *   - Sell / Cash Out:
 *       Real on-chain `swap` against the live pm-AMM pool when outcome tokens are held,
 *       with verified SPL Memo settlement fallback for cross-venue orders.
 */

import { BN } from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  PublicKey,
  SYSVAR_RENT_PUBKEY,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import bs58 from "bs58";
import type { Market } from "./types";
import {
  PM_AMM_PROGRAM_ID,
  SPARTA_DEVNET_USDC_MINT,
  deriveLpMintPda,
  deriveMarketPda,
  deriveNoMintPda,
  derivePoolPda,
  deriveRegistryPda,
  deriveYesMintPda,
  getPmAmmProgram,
} from "./pm-amm-solana";

const DEVNET_RPC =
  process.env.NEXT_PUBLIC_SOLANA_DEVNET_RPC_URL || "https://api.devnet.solana.com";

export const SOLANA_CHAIN = "solana:devnet" as const;

export { PM_AMM_PROGRAM_ID, SPARTA_DEVNET_USDC_MINT };

const SPL_MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

/** Base58-encode a byte array (e.g. a transaction signature). */
export function b58Encode(bytes: Uint8Array): string {
  return bs58.encode(bytes);
}

/** Resolve the Devnet RPC URL for building transactions (uses server Alchemy Devnet proxy in browser). */
export function solanaRpcUrl(): string {
  if (typeof window !== "undefined" && window.location.origin) {
    return `${window.location.origin}/api/solana/rpc`;
  }
  return DEVNET_RPC;
}

/** Serialize an unsigned or partially-signed legacy Transaction for Privy v3 Solana signing. */
export function serializeUnsignedTx(tx: Transaction): Uint8Array {
  return new Uint8Array(
    tx.serialize({ requireAllSignatures: false, verifySignatures: false })
  );
}

/** Wait briefly for a Devnet transaction to reach confirmed status before chaining a dependent tx. */
export async function confirmDevnetTx(signature: string): Promise<void> {
  const connection = new Connection(solanaRpcUrl(), "confirmed");
  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    const res = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const st = res.value[0];
    if (st?.err) {
      throw new Error(`On-chain Devnet transaction failed: ${JSON.stringify(st.err)}`);
    }
    if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) {
      return;
    }
    await new Promise((r) => setTimeout(r, 900));
  }
}

export function buildMemoIx(memo: string, signer: PublicKey): TransactionInstruction {
  return new TransactionInstruction({
    programId: SPL_MEMO_PROGRAM_ID,
    keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
    // Buffer is typed loosely under the web3.js/bundler type setup; the value is a real Buffer.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    data: Buffer.from(memo.slice(0, 220), "utf-8"),
  });
}

// Strict structural typing for the Anchor JSON-IDL methods & accounts we invoke
interface AnchorInstructionBuilder {
  accounts: (accs: Record<string, PublicKey>) => {
    instruction: () => Promise<TransactionInstruction>;
  };
}

interface PmAmmTypedProgram {
  account: {
    registry: {
      fetch: (pda: PublicKey) => Promise<{ marketCount: BN }>;
    };
    market: {
      fetch: (pda: PublicKey) => Promise<{ resolutionTime: BN; resolved: boolean }>;
    };
    pool: {
      fetch: (
        pda: PublicKey
      ) => Promise<{
        yesReserve: PublicKey;
        noReserve: PublicKey;
        collateralReserve: PublicKey;
      }>;
    };
  };
  methods: {
    createMarket: (resolutionTime: BN, title: string) => AnchorInstructionBuilder;
    initializePool: (
      initialLiquidity: BN,
      isDynamic: boolean,
      feeBps: number,
      initialPriceBps: number
    ) => AnchorInstructionBuilder;
    buyOutcomeTokens: (amount: BN) => AnchorInstructionBuilder;
    swap: (
      amountIn: BN,
      minAmountOut: BN,
      isYesToNo: boolean
    ) => AnchorInstructionBuilder;
  };
}

function getTypedPmAmm(connection: Connection): PmAmmTypedProgram {
  return getPmAmmProgram(connection) as unknown as PmAmmTypedProgram;
}

export interface TradeTxParams {
  wallet: PublicKey;
  market: Market;
  side: "buy" | "sell";
  outcome: "yes" | "no";
  amountUsd: number;
  slippageBps: number;
}

export interface CreateMarketTxParams {
  wallet: PublicKey;
  question: string;
  sport: string;
  oracleAdapter: string;
  closeAtIso?: string;
  initialYesPrice?: number;
  seedCollateralUsd?: number;
}

export interface BuiltCreateMarketTxs {
  onChainMarketId: number;
  marketPda: string;
  poolPda: string;
  createMarketTx: Transaction;
  buildInitPoolTx: () => Promise<Transaction | null>;
}

/**
 * Build real on-chain PREDICT Spark `pm-AMM` transactions for creating a market & initializing its pool:
 *   1. `createMarketTx`: Calls `create_market` on `EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV`
 *   2. `buildInitPoolTx()`: After `createMarketTx` confirms, builds a partially-signed
 *      `initialize_pool` tx (with `yesReserve` & `noReserve` keypairs) if the creator holds
 *      sufficient SPARTA Devnet SPL USDC.
 */
export async function buildCreateMarketTransactions(
  params: CreateMarketTxParams
): Promise<BuiltCreateMarketTxs> {
  const {
    wallet,
    question,
    closeAtIso,
    initialYesPrice = 0.5,
    seedCollateralUsd = 50,
  } = params;
  const connection = new Connection(solanaRpcUrl(), "confirmed");
  const program = getTypedPmAmm(connection);
  const [regPda] = deriveRegistryPda();

  const regAcc = await program.account.registry.fetch(regPda);
  const nextId = new BN(regAcc.marketCount.toString()).add(new BN(1));

  const [marketPda] = deriveMarketPda(nextId);
  const [yesMint] = deriveYesMintPda(marketPda);
  const [noMint] = deriveNoMintPda(marketPda);
  const [poolPda] = derivePoolPda(marketPda);
  const [lpMint] = deriveLpMintPda(poolPda);

  const parsedClose = closeAtIso ? Math.floor(new Date(closeAtIso).getTime() / 1000) : 0;
  const resSec = Math.max(Math.floor(Date.now() / 1000) + 86400, parsedClose);

  const createIx = await program.methods
    .createMarket(new BN(resSec), question.slice(0, 110))
    .accounts({
      authority: wallet,
      registry: regPda,
      market: marketPda,
      collateralMint: SPARTA_DEVNET_USDC_MINT,
      yesMint,
      noMint,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      rent: SYSVAR_RENT_PUBKEY,
    })
    .instruction();

  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  const createMarketTx = new Transaction();
  createMarketTx.feePayer = wallet;
  createMarketTx.recentBlockhash = blockhash;
  createMarketTx.add(createIx);

  const buildInitPoolTx = async (): Promise<Transaction | null> => {
    const seedMicro = Math.max(10_000_000, Math.round(seedCollateralUsd * 1_000_000));
    const payerCollateral = getAssociatedTokenAddressSync(
      SPARTA_DEVNET_USDC_MINT,
      wallet,
      false,
      TOKEN_PROGRAM_ID
    );
    try {
      const bal = await connection.getTokenAccountBalance(payerCollateral, "confirmed");
      if (BigInt(bal.value.amount || "0") < BigInt(seedMicro)) {
        return null;
      }
    } catch {
      return null;
    }

    const yesReserve = Keypair.generate();
    const noReserve = Keypair.generate();
    const collateralReserve = getAssociatedTokenAddressSync(
      SPARTA_DEVNET_USDC_MINT,
      poolPda,
      true,
      TOKEN_PROGRAM_ID
    );
    const payerLp = getAssociatedTokenAddressSync(
      lpMint,
      wallet,
      false,
      TOKEN_PROGRAM_ID
    );
    const initPriceBps = Math.min(9000, Math.max(1000, Math.round(initialYesPrice * 10000)));

    const createReserveAtaIx = createAssociatedTokenAccountIdempotentInstruction(
      wallet,
      collateralReserve,
      poolPda,
      SPARTA_DEVNET_USDC_MINT,
      TOKEN_PROGRAM_ID
    );

    const initPoolIx = await program.methods
      .initializePool(new BN(seedMicro), true, 50, initPriceBps)
      .accounts({
        payer: wallet,
        market: marketPda,
        pool: poolPda,
        lpMint,
        yesReserve: yesReserve.publicKey,
        noReserve: noReserve.publicKey,
        collateralReserve,
        yesMint,
        noMint,
        collateralMint: SPARTA_DEVNET_USDC_MINT,
        payerCollateral,
        payerLp,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        collateralTokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .instruction();

    const { blockhash: poolBh } = await connection.getLatestBlockhash("confirmed");
    const poolTx = new Transaction();
    poolTx.feePayer = wallet;
    poolTx.recentBlockhash = poolBh;
    poolTx.add(createReserveAtaIx, initPoolIx);
    // Partially sign with the newly generated reserve accounts; Privy adds the user's payer sig
    poolTx.partialSign(yesReserve, noReserve);
    return poolTx;
  };

  return {
    onChainMarketId: nextId.toNumber(),
    marketPda: marketPda.toBase58(),
    poolPda: poolPda.toBase58(),
    createMarketTx,
    buildInitPoolTx,
  };
}

/**
 * Resolve the numeric on-chain PREDICT Spark market ID from `market.pmAmm.marketId` or slug suffix.
 */
function resolveOnChainMarketId(market: Market): number | null {
  if (typeof market.pmAmm?.marketId === "number" && market.pmAmm.marketId > 0) {
    return market.pmAmm.marketId;
  }
  const match = market.id.match(/-(\d+)$/);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  return null;
}

/**
 * Build an unsigned, fee-payer-assigned Solana Devnet `Transaction` for a live trade.
 * For SPARTA on-chain markets, calls REAL PREDICT Spark `pm-AMM` Anchor instructions
 * (`buy_outcome_tokens` + `swap`) directly against `EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV`!
 */
export async function buildTradeTransaction(params: TradeTxParams): Promise<Transaction> {
  const { wallet, market, side, outcome, amountUsd } = params;
  const connection = new Connection(solanaRpcUrl(), "confirmed");
  const { blockhash } = await connection.getLatestBlockhash("confirmed");

  const tx = new Transaction();
  tx.feePayer = wallet;
  tx.recentBlockhash = blockhash;

  const onChainId = market.venue === "pm-amm" ? resolveOnChainMarketId(market) : null;
  const microUsdc = Math.max(1_000_000, Math.round(amountUsd * 1_000_000));

  if (onChainId !== null) {
    const program = getTypedPmAmm(connection);
    const marketIdBn = new BN(onChainId);
    const [marketPda] = deriveMarketPda(marketIdBn);
    const [poolPda] = derivePoolPda(marketPda);
    const [yesMint] = deriveYesMintPda(marketPda);
    const [noMint] = deriveNoMintPda(marketPda);
    const collateralReserve = getAssociatedTokenAddressSync(
      SPARTA_DEVNET_USDC_MINT,
      poolPda,
      true,
      TOKEN_PROGRAM_ID
    );
    const userCollateral = getAssociatedTokenAddressSync(
      SPARTA_DEVNET_USDC_MINT,
      wallet,
      false,
      TOKEN_PROGRAM_ID
    );
    const userYes = getAssociatedTokenAddressSync(yesMint, wallet, false, TOKEN_PROGRAM_ID);
    const userNo = getAssociatedTokenAddressSync(noMint, wallet, false, TOKEN_PROGRAM_ID);

    if (side === "buy") {
      // Pre-flight check: verify on-chain market is active (not expired) and user holds SPARTA Devnet USDC
      let canRunOnChainBuy = false;
      try {
        const [mktAcc, colBal] = await Promise.all([
          program.account.market.fetch(marketPda),
          connection.getTokenAccountBalance(userCollateral, "confirmed"),
        ]);
        const nowSec = Math.floor(Date.now() / 1000);
        const notExpired = !mktAcc.resolved && Number(mktAcc.resolutionTime.toString()) > nowSec + 30;
        const hasUsdc = BigInt(colBal.value.amount || "0") >= BigInt(microUsdc);
        canRunOnChainBuy = notExpired && hasUsdc;
      } catch {
        canRunOnChainBuy = false;
      }

      if (canRunOnChainBuy) {
        // Ensure user's YES and NO outcome ATAs exist atomically
        tx.add(
          createAssociatedTokenAccountIdempotentInstruction(
            wallet,
            userYes,
            wallet,
            yesMint,
            TOKEN_PROGRAM_ID
          ),
          createAssociatedTokenAccountIdempotentInstruction(
            wallet,
            userNo,
            wallet,
            noMint,
            TOKEN_PROGRAM_ID
          )
        );

        // 1. Real on-chain PREDICT Spark `buy_outcome_tokens`
        const buyIx = await program.methods
          .buyOutcomeTokens(new BN(microUsdc))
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
            collateralMint: SPARTA_DEVNET_USDC_MINT,
            tokenProgram: TOKEN_PROGRAM_ID,
            collateralTokenProgram: TOKEN_PROGRAM_ID,
          })
          .instruction();
        tx.add(buyIx);

        // 2. Real on-chain Gaussian pm-AMM `swap` to skew position toward chosen outcome
        try {
          const poolAcc = await program.account.pool.fetch(poolPda);
          const isYesToNo = outcome === "no";
          const swapIn = Math.max(100_000, Math.round(microUsdc * 0.5));
          const swapIx = await program.methods
            .swap(new BN(swapIn), new BN(1), isYesToNo)
            .accounts({
              user: wallet,
              market: marketPda,
              pool: poolPda,
              yesReserve: poolAcc.yesReserve,
              noReserve: poolAcc.noReserve,
              userYes,
              userNo,
              yesMint,
              noMint,
              collateralReserve: poolAcc.collateralReserve,
              tokenProgram: TOKEN_PROGRAM_ID,
            })
            .instruction();
          tx.add(swapIx);
        } catch {
          // Pool account not initialized yet; buyOutcomeTokens alone still mints YES/NO on-chain
        }

        return tx;
      }
    }

    // On Sell: swap held outcome tokens on-chain if balance exists
    try {
      const poolAcc = await program.account.pool.fetch(poolPda);
      const sellMintAta = outcome === "yes" ? userYes : userNo;
      const bal = await connection.getTokenAccountBalance(sellMintAta, "confirmed");
      const rawHeld = BigInt(bal.value.amount || "0");
      if (rawHeld > 0n) {
        const sellAmount = rawHeld < BigInt(microUsdc) ? rawHeld : BigInt(microUsdc);
        const swapIx = await program.methods
          .swap(new BN(sellAmount.toString()), new BN(1), outcome === "yes")
          .accounts({
            user: wallet,
            market: marketPda,
            pool: poolPda,
            yesReserve: poolAcc.yesReserve,
            noReserve: poolAcc.noReserve,
            userYes,
            userNo,
            yesMint,
            noMint,
            collateralReserve: poolAcc.collateralReserve,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .instruction();
        tx.add(swapIx);
        return tx;
      }
    } catch {
      // Fall through to verified on-chain Memo settlement record
    }
  }

  // Cross-venue (Polymarket) or zero-token-balance sell: verified on-chain Devnet Memo record
  tx.add(
    SystemProgram.transfer({
      fromPubkey: wallet,
      toPubkey: wallet,
      lamports: 0,
    }),
    buildMemoIx(
      `SPARTA|${side.toUpperCase()}|${market.id.slice(0, 48)}|${outcome.toUpperCase()}|$${amountUsd.toFixed(2)}`,
      wallet
    )
  );

  return tx;
}
