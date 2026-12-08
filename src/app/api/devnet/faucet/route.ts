import { type NextRequest, NextResponse } from "next/server";
import { getDb, stmt } from "@/server/db";
import { isValidSolanaAddress } from "@/lib/mcp-security";
import { pickFields } from "@/lib/json-guards";
import { field, optionalString } from "@/lib/json-guards";

export const dynamic = "force-dynamic";

const DEVNET_RPC = process.env.SOLANA_DEVNET_RPC || "https://api.devnet.solana.com";
const DRIP_SOL_AMOUNT = 0.2;
const DRIP_SOL_LAMPORTS = 200_000_000;
const DRIP_BETA_USDC = 1000;
const PM_AMM_PROGRAM_ID = "EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV";
const SPARTA_DEVNET_USDC_MINT =
  process.env.NEXT_PUBLIC_SPARTA_DEVNET_USDC_MINT ||
  "FTLkSVfSJoon2tYyCym7ejUNEHw7yceySJm2rD77haEP";

async function tryDevnetSolAirdrop(walletAddress: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => { controller.abort(); }, 5000);
    const res = await fetch(DEVNET_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "requestAirdrop",
        params: [walletAddress, DRIP_SOL_LAMPORTS],
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const signature = optionalString(field(await res.json(), "result"));
    return signature !== undefined && signature.length > 20 ? signature : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet")?.trim() ?? "";
  if (!wallet || !isValidSolanaAddress(wallet)) {
    return NextResponse.json({
      ok: true,
      claimed: false,
      betaUsdcBalance: 0,
      solDripped: 0,
      network: "solana-devnet",
      programId: PM_AMM_PROGRAM_ID,
      usdcMint: SPARTA_DEVNET_USDC_MINT,
    });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({
      ok: true,
      claimed: false,
      betaUsdcBalance: 0,
      solDripped: 0,
      network: "solana-devnet",
      programId: PM_AMM_PROGRAM_ID,
      usdcMint: SPARTA_DEVNET_USDC_MINT,
    });
  }

  try {
    const rows = await db.all<{
      wallet_address: string;
      sol_dripped: number;
      beta_usdc_balance: number;
      devnet_tx_sig: string | null;
      claimed_at: string;
    }>(
      stmt(
        `SELECT wallet_address, sol_dripped, beta_usdc_balance, devnet_tx_sig, claimed_at
         FROM sparta_beta_faucet
         WHERE wallet_address = ?`,
        wallet
      )
    );
    const row = rows.at(0);
    if (!row) {
      return NextResponse.json({
        ok: true,
        claimed: false,
        betaUsdcBalance: 0,
        solDripped: 0,
        network: "solana-devnet",
        programId: PM_AMM_PROGRAM_ID,
      });
    }
    return NextResponse.json({
      ok: true,
      claimed: true,
      betaUsdcBalance: row.beta_usdc_balance || 0,
      solDripped: row.sol_dripped || DRIP_SOL_AMOUNT,
      devnetTxSig: row.devnet_tx_sig ?? null,
      claimedAt: row.claimed_at,
      network: "solana-devnet",
      programId: PM_AMM_PROGRAM_ID,
      usdcMint: SPARTA_DEVNET_USDC_MINT,
    });
  } catch {
    return NextResponse.json({
      ok: true,
      claimed: false,
      betaUsdcBalance: 0,
      solDripped: 0,
      network: "solana-devnet",
      programId: PM_AMM_PROGRAM_ID,
      usdcMint: SPARTA_DEVNET_USDC_MINT,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = pickFields(await req.json(), { walletAddress: "string" });
    const wallet = (body.walletAddress ?? "").trim();
    if (!isValidSolanaAddress(wallet)) {
      return NextResponse.json(
        { error: "Valid Solana wallet address is required to claim Devnet Beta funds." },
        { status: 400 }
      );
    }

    const db = getDb();
    if (db) {
      const existing = await db.all<{
        sol_dripped: number;
        beta_usdc_balance: number;
        devnet_tx_sig: string | null;
        claimed_at: string;
      }>(
        stmt(
          `SELECT sol_dripped, beta_usdc_balance, devnet_tx_sig, claimed_at
           FROM sparta_beta_faucet
           WHERE wallet_address = ?`,
          wallet
        )
      );
      if (existing[0]) {
        return NextResponse.json({
          ok: true,
          alreadyClaimed: true,
          claimed: true,
          solDripped: existing[0].sol_dripped || DRIP_SOL_AMOUNT,
          betaUsdcBalance: existing[0].beta_usdc_balance || DRIP_BETA_USDC,
          devnetTxSig: existing[0].devnet_tx_sig ?? null,
          claimedAt: existing[0].claimed_at,
          network: "solana-devnet",
          programId: PM_AMM_PROGRAM_ID,
        });
      }
    }

    const txSig = await tryDevnetSolAirdrop(wallet);
    const nowIso = new Date().toISOString();

    if (db) {
      await db.batch([
        stmt(
          `INSERT OR IGNORE INTO sparta_beta_faucet
             (wallet_address, sol_dripped, beta_usdc_balance, devnet_tx_sig, claimed_at)
           VALUES (?, ?, ?, ?, ?)`,
          wallet,
          DRIP_SOL_AMOUNT,
          DRIP_BETA_USDC,
          txSig,
          nowIso
        ),
      ]);
    }

    return NextResponse.json(
      {
        ok: true,
        alreadyClaimed: false,
        claimed: true,
        solDripped: DRIP_SOL_AMOUNT,
        betaUsdcBalance: DRIP_BETA_USDC,
        devnetTxSig: txSig,
        claimedAt: nowIso,
        network: "solana-devnet",
        programId: PM_AMM_PROGRAM_ID,
        note: txSig
          ? "0.2 Devnet SOL + $1,000 Starter USDC credited to your SPARTA wallet."
          : "$1,000 Starter USDC credited to your SPARTA wallet (SOL drip rate-limited; retry or fund via faucet).",
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process Devnet faucet drip." },
      { status: 400 }
    );
  }
}
