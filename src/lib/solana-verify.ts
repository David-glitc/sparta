/**
 * On-Chain Solana Transaction Verification & Mainnet Strict Guardrails
 * Verifies confirmed Solana signatures against NEXT_PUBLIC_SOLANA_RPC_URL
 * before recording mainnet/devnet order fills.
 */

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
  const rpcUrl = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getSignatureStatuses",
        params: [[txSignature], { searchTransactionHistory: true }],
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return { verified: false, error: `Solana RPC HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      result?: {
        value?: Array<{ err?: unknown; confirmationStatus?: string } | null>;
      };
    };
    const status = json.result?.value?.[0];
    if (!status) return { verified: false, error: "Transaction not found on-chain yet." };
    if (status.err) return { verified: false, error: "Transaction failed on-chain." };
    return {
      verified:
        status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized",
      confirmationStatus: status.confirmationStatus,
    };
  } catch (e) {
    return {
      verified: false,
      error: e instanceof Error ? e.message : "RPC verification timeout",
    };
  }
}
