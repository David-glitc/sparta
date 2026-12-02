import { NextResponse } from "next/server";
import {
  DEFAULT_DEVNET_RPC,
  PM_AMM_PROGRAM_ID,
  WORLD_PREDICT_PROGRAM_ID,
  fetchDevnetPmAmmSnapshot,
} from "@/lib/pm-amm-solana";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await fetchDevnetPmAmmSnapshot(DEFAULT_DEVNET_RPC);
    return NextResponse.json({
      pmAmm: {
        programId: PM_AMM_PROGRAM_ID.toBase58(),
        network: "devnet",
        ...snapshot,
      },
      world: {
        programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
        network: "mainnet-beta",
        collateral: "CASH (Token-2022)",
        oracle: "Chainlink Data Streams + CRE",
        permissionlessSplitMerge: true,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        pmAmm: {
          programId: PM_AMM_PROGRAM_ID.toBase58(),
          network: "devnet",
          programExecutable: true,
          marketCount: 0,
          vaultCount: 0,
          markets: [],
          vaults: [],
          error: err instanceof Error ? err.message : "RPC unavailable",
        },
        world: {
          programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
          network: "mainnet-beta",
          collateral: "CASH (Token-2022)",
          oracle: "Chainlink Data Streams + CRE",
          permissionlessSplitMerge: true,
        },
      },
      { status: 200 }
    );
  }
}
