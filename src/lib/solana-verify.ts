/**
 * On-Chain Solana Transaction Verification & Guardrails
 * Verifies confirmed Solana Devnet signatures via Alchemy Devnet RPC rotation.
 */
import { devnetRpcCall } from "@/lib/solana-rpc";
import { field, isRecord, optionalString } from "@/lib/json-guards";

interface SignatureStatus {
  err: unknown;
  confirmationStatus: string | undefined;
}

/** getSignatureStatuses for one signature: its status, or null while the cluster hasn't seen it. */
function readFirstSignatureStatus(result: unknown): { status: SignatureStatus | null } | undefined {
  const list = field(result, "value");
  if (!Array.isArray(list)) return undefined;
  const first: unknown = list[0];
  if (!isRecord(first)) return { status: null };
  return { status: { err: first.err ?? null, confirmationStatus: optionalString(first.confirmationStatus) } };
}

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
    const result = await devnetRpcCall(
      "getSignatureStatuses",
      [[txSignature], { searchTransactionHistory: true }],
      readFirstSignatureStatus
    );
    const status = result?.status;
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
