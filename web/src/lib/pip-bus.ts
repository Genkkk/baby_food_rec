/**
 * A tiny event bus for Pip surfaces. The app shell (and any page) can ask
 * Pip to open or to send a message without importing the chat component —
 * keeps the shell and the agent UI loosely coupled.
 */

export const PIP_OPEN = "tinytable:pip-open";
export const PIP_CLOSE = "tinytable:pip-close";
export const PIP_ASK = "tinytable:pip-ask";

export function openPip(): void {
  window.dispatchEvent(new CustomEvent(PIP_OPEN));
}

export function closePip(): void {
  window.dispatchEvent(new CustomEvent(PIP_CLOSE));
}

/** Open Pip's chat and immediately send a text (nudge actions use this). */
export function askPip(text: string): void {
  window.dispatchEvent(new CustomEvent(PIP_ASK, { detail: { text } }));
}

export function onPipEvent(handler: (kind: "open" | "close" | "ask", text?: string) => void): () => void {
  const open = () => handler("open");
  const close = () => handler("close");
  const ask = (e: Event) => handler("ask", (e as CustomEvent<{ text: string }>).detail?.text);
  window.addEventListener(PIP_OPEN, open);
  window.addEventListener(PIP_CLOSE, close);
  window.addEventListener(PIP_ASK, ask);
  return () => {
    window.removeEventListener(PIP_OPEN, open);
    window.removeEventListener(PIP_CLOSE, close);
    window.removeEventListener(PIP_ASK, ask);
  };
}
