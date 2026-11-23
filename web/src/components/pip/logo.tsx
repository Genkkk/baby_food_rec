import { Pip } from "./pip";

/** The TinyTable wordmark with Pip sitting before it. */
export function Logo({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span
        className={
          "inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-butter bg-butter-soft " + className
        }
      >
        <Pip mood="happy" size={30} />
      </span>
    );
  }
  return (
    <span className={"inline-flex items-center gap-1.5 " + className}>
      <Pip mood="wave" size={34} />
      <span className="font-display text-[22px] font-extrabold tracking-tight text-cocoa">
        Tiny<span className="text-peach-deep">Table</span>
      </span>
    </span>
  );
}
