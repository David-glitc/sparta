// Copies text and says whether it worked. The Clipboard API is missing over plain HTTP and in some
// in-app browsers, and writeText rejects when permission is refused, so "Copied" must wait for this.
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !("clipboard" in navigator)) return false;
    await navigator.clipboard.writeText(text);

    return true;
  } catch {
    return false;
  }
}
