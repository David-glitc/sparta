export const DEMO_HANDLE = "alex_sports";

// Until real auth lands (P0-4), the signed-in handle is whatever the local session saved.
export function currentHandle(): string {
  try {
    const saved = localStorage.getItem("sparta_privy_user_v2");
    const handle = saved ? (JSON.parse(saved) as { handle?: string }).handle : undefined;

    return handle || DEMO_HANDLE;
  } catch {
    return DEMO_HANDLE;
  }
}
