import { Connection, PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY } from "@solana/web3.js";
import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import idl from "@/idl/pm_amm.json";

export const PM_AMM_PROGRAM_ID = new PublicKey(
  "EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV"
);

export const SPARTA_DEVNET_USDC_MINT = new PublicKey(
  process.env.NEXT_PUBLIC_SPARTA_DEVNET_USDC_MINT ||
    "FTLkSVfSJoon2tYyCym7ejUNEHw7yceySJm2rD77haEP"
);

export const USDG_DEVNET_MINT = new PublicKey(
  "4F6PM96JJxngmHnZLBh9n58RH4aTVNWvDs2nuwrT5BP7"
);

export const TOKEN_2022_PROGRAM_ID = new PublicKey(
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
);

export const WORLD_PREDICT_PROGRAM_ID = new PublicKey(
  "prediCtPZCttYMvm2W3PtxmMxLmT1dtN7riU6Cxh6tM"
);

export const DEFAULT_DEVNET_RPC =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

export function deriveRegistryPda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("registry")], PM_AMM_PROGRAM_ID);
}

export function deriveMarketPda(marketId: BN): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("market"), marketId.toArrayLike(Buffer, "le", 8)],
    PM_AMM_PROGRAM_ID
  );
}

export function deriveYesMintPda(marketPda: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("yes_mint"), marketPda.toBuffer()],
    PM_AMM_PROGRAM_ID
  );
}

export function deriveNoMintPda(marketPda: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("no_mint"), marketPda.toBuffer()],
    PM_AMM_PROGRAM_ID
  );
}

export function derivePoolPda(marketPda: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("pool"), marketPda.toBuffer()],
    PM_AMM_PROGRAM_ID
  );
}

export function deriveLpMintPda(poolPda: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("lp_mint"), poolPda.toBuffer()],
    PM_AMM_PROGRAM_ID
  );
}

export function deriveVaultPda(vaultId: BN): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), vaultId.toArrayLike(Buffer, "le", 8)],
    PM_AMM_PROGRAM_ID
  );
}

export function deriveCommitterPda(
  vaultPda: PublicKey,
  user: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("committer"), vaultPda.toBuffer(), user.toBuffer()],
    PM_AMM_PROGRAM_ID
  );
}

export interface BrowserSolanaWallet {
  publicKey: PublicKey;
  signTransaction: <T>(tx: T) => Promise<T>;
  signAllTransactions: <T>(txs: T[]) => Promise<T[]>;
}

export function getPmAmmProgram(
  connection: Connection,
  wallet?: BrowserSolanaWallet
) {
  const effectiveWallet =
    wallet ||
    ({
      publicKey: PM_AMM_PROGRAM_ID,
      // Read-only provider: any attempt to sign rejects, as a wallet that declined would.
      signTransaction: () => Promise.reject(new Error("Connect a Solana wallet to sign transactions.")),
      signAllTransactions: () => Promise.reject(new Error("Connect a Solana wallet to sign transactions.")),
    } as BrowserSolanaWallet);

  const provider = new AnchorProvider(connection, effectiveWallet as never, {
    commitment: "confirmed",
  });
  return new Program(idl as never, provider);
}

export interface DevnetProgramSnapshot {
  rpc: string;
  programExecutable: boolean;
  marketCount: number;
  vaultCount: number;
  markets: Array<{
    publicKey: string;
    marketId: number;
    title: string;
    resolutionTime: number;
    resolved: boolean;
  }>;
  vaults: Array<{
    publicKey: string;
    vaultId: number;
    title: string;
    yesCommitted: number;
    noCommitted: number;
    commitEndTime: number;
    launched: boolean;
  }>;
}

/**
 * Fetches live on-chain pm-AMM Markets and Commitment Vaults from Solana Devnet.
 * Fails gracefully if RPC is rate-limited or offline.
 */
export async function fetchDevnetPmAmmSnapshot(
  rpcUrl: string = DEFAULT_DEVNET_RPC
): Promise<DevnetProgramSnapshot> {
  const connection = new Connection(rpcUrl, "confirmed");
  const info = await connection.getAccountInfo(PM_AMM_PROGRAM_ID);
  if (!info || !info.executable) {
    return {
      rpc: rpcUrl,
      programExecutable: false,
      marketCount: 0,
      vaultCount: 0,
      markets: [],
      vaults: [],
    };
  }

  const program = getPmAmmProgram(connection);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const accs = program.account as any;

  const [rawMarkets, rawVaults] = await Promise.all([
    accs.market.all().catch(() => []),
    accs.vault.all().catch(() => []),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markets = rawMarkets.slice(0, 12).map((m: any) => ({
    publicKey: m.publicKey.toBase58(),
    marketId: Number(m.account.marketId?.toString?.() ?? 0),
    title: String(m.account.title ?? "Untitled pm-AMM Market"),
    resolutionTime: Number(m.account.resolutionTime?.toString?.() ?? 0),
    resolved: Boolean(m.account.resolved),
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vaults = rawVaults.slice(0, 12).map((v: any) => ({
    publicKey: v.publicKey.toBase58(),
    vaultId: Number(v.account.vaultId?.toString?.() ?? 0),
    title: String(v.account.title ?? "Untitled Commitment Vault"),
    yesCommitted: Number(v.account.totalYes?.toString?.() ?? 0) / 1e6,
    noCommitted: Number(v.account.totalNo?.toString?.() ?? 0) / 1e6,
    commitEndTime: Number(v.account.commitEndTime?.toString?.() ?? 0),
    launched: Boolean(v.account.launched),
  }));

  return {
    rpc: rpcUrl,
    programExecutable: true,
    marketCount: rawMarkets.length,
    vaultCount: rawVaults.length,
    markets,
    vaults,
  };
}

/**
 * Submit a real on-chain `initialize_vault` instruction to PREDICT Spark pm-AMM on Devnet.
 */
export async function submitInitializeVaultTx(params: {
  wallet: BrowserSolanaWallet;
  title: string;
  resolutionTimeSec: number;
  commitDurationSec: number;
  rpcUrl?: string;
}): Promise<{ signature: string; vaultPda: string; vaultId: number }> {
  const connection = new Connection(params.rpcUrl || DEFAULT_DEVNET_RPC, "confirmed");
  const program = getPmAmmProgram(connection, params.wallet);
  const vaultIdNum = Math.floor(Date.now() / 1000) % 1_000_000_000;
  const vaultId = new BN(vaultIdNum);
  const [vaultPda] = deriveVaultPda(vaultId);

  const collateralVault = getAssociatedTokenAddressSync(
    USDG_DEVNET_MINT,
    vaultPda,
    true,
    TOKEN_2022_PROGRAM_ID
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sig: string = await (program.methods as any)
    .initializeVault(
      vaultId,
      new BN(params.resolutionTimeSec),
      params.title.slice(0, 120),
      new BN(params.commitDurationSec)
    )
    .accounts({
      authority: params.wallet.publicKey,
      vault: vaultPda,
      collateralMint: USDG_DEVNET_MINT,
      collateralVault,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      collateralTokenProgram: TOKEN_2022_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      rent: SYSVAR_RENT_PUBKEY,
    })
    .rpc();

  return { signature: sig, vaultPda: vaultPda.toBase58(), vaultId: vaultIdNum };
}
