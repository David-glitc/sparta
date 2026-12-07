/**
 * On-Chain Solana Transaction Verification & Guardrails
 * Verifies confirmed Solana Devnet signatures via Alchemy Devnet RPC rotation.
 */
import { devnetRpcCall } from "@/lib/solana-rpc";

export function isMainnetStrictMode(): boolean {
  return process.env.NEXT_PUBLIC_MAINNET_STRICT === "true";
}

export async function verifySolanaTxSignature(txSignature: string): Promise<{
  verified: boolean;
  confirmationStatus?: string;
  error?: string;
}> {
  if (!txSignature || txSignature.length < 32) {
    return { verified: false, error: "Invalid Solana transaction signature." };
  }
  try {
    const result = await devnetRpcCall<{
      value?: Array<{ err?: unknown; confirmationStatus?: string } | null>;
    }>("getSignatureStatuses", [[txSignature], { searchTransactionHistory: true }]);
    const status = result?.value?.[0];
    if (!status) {
      return { verified: false, error: "Transaction still propagating on Solana Devnet." };
    }
    if (status.err) {
      return { verified: false, error: "Transaction failed on-chain." };
    }
    return {
      verified:
        status.confirmationStatus === "processed" ||
        status.confirmationStatus === "confirmed" ||
        status.confirmationStatus === "finalized",
      confirmationStatus: status.confirmationStatus,
    };
  } catch (e) {
    return {
      verified: false,
      error: e instanceof Error ? e.message : "RPC verification timeout",
    };
  }
}
