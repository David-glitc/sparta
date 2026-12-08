import type { AuthUser } from "@/components/AuthModal";
import { field, optionalString, pickFields } from "@/lib/json-guards";

export const DEMO_HANDLE = "alex_sports";

// Until real auth lands (P0-4), the signed-in handle is whatever the local session saved.
export function currentHandle(): string {
  try {
    const saved = localStorage.getItem("sparta_privy_user_v2");
    const handle = saved ? optionalString(field(JSON.parse(saved), "handle")) : undefined;

    return handle || DEMO_HANDLE;
  } catch {
    return DEMO_HANDLE;
  }
}

/** A signed-in user as saved in localStorage; anything missing the required fields reads as no user. */
export function readAuthUser(value: unknown): AuthUser | undefined {
  const u = pickFields(value, {
    handle: "string",
    displayName: "string",
    avatarInitials: "string",
    authMethod: ["google", "wallet"],
    email: "string",
    walletAddress: "string",
    privyId: "string",
    verifiedSignature: "string",
  });
  if (u.handle === undefined || u.displayName === undefined || u.avatarInitials === undefined || !u.authMethod) {
    return undefined;
  }
  return { ...u, handle: u.handle, displayName: u.displayName, avatarInitials: u.avatarInitials, authMethod: u.authMethod };
}
