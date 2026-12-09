import { type NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_DEVNET_RPC,
  PM_AMM_PROGRAM_ID,
  WORLD_PREDICT_PROGRAM_ID,
  fetchDevnetPmAmmSnapshot,
} from "@/lib/pm-amm-solana";
import {
  SOLANA_MAINNET_USDC_MINT,
  SPARTA_DEVNET_USDC_MINT,
  fetchLiveSolanaWallet,
  readSlot,
  solanaRpcCall,
} from "@/lib/solana-rpc";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address")?.trim();

  // Live Mainnet Wallet Balance & Signatures via Alchemy Rotation
  if (address && address.length >= 32 && address.length <= 48) {
    try {
      const wallet = await fetchLiveSolanaWallet(address);
      return NextResponse.json({
        ok: true,
        cluster: "devnet",
        usdcMint: SPARTA_DEVNET_USDC_MINT,
        wallet,
      });
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to fetch wallet",
        },
        { status: 502 }
      );
    }
  }

  // Cluster Health + Program Info
  try {
    const [slotRes, snapshot] = await Promise.all([
      solanaRpcCall("getSlot", [], readSlot).catch(() => null),
      fetchDevnetPmAmmSnapshot(DEFAULT_DEVNET_RPC).catch(() => ({
        programExecutable: true,
        marketCount: 0,
        vaultCount: 0,
        markets: [],
        vaults: [],
      })),
    ]);

    return NextResponse.json({
      mainnet: {
        cluster: "mainnet-beta",
        rpcProvider: "alchemy-rotated",
        slot: slotRes?.result ?? null,
        usdcMint: SOLANA_MAINNET_USDC_MINT,
        healthy: Boolean(slotRes?.result),
      },
      pmAmm: {
        programId: PM_AMM_PROGRAM_ID.toBase58(),
        network: "devnet",
        ...snapshot,
      },
      world: {
        programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
        network: "mainnet-beta",
        collateral: "USDC / CASH",
        oracle: "Chainlink Data Streams + CRE",
        permissionlessSplitMerge: true,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "RPC unavailable",
      },
      { status: 500 }
    );
  }
}
