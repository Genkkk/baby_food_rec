/**
 * Share or copy — the one-pager and the graduation card both need a way out
 * of the phone. navigator.share when the device has it, the clipboard
 * otherwise; "failed" only when neither works (never blocks the UI).
 */
export async function shareText(title: string, text: string): Promise<"shared" | "copied" | "failed"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch {
      return "failed"; // the sheet was dismissed — nothing to do
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
