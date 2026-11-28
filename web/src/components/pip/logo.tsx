import { Pip } from "./pip";

/** The TinyTable wordmark with Pip sitting before it. */
export function Logo({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span
        className={
          "inline-flex h-10 w-10 items-center justify-center rounded-full bg-butter " + className
        }
      >
        <Pip mood="happy" size={30} />
      </span>
    );
  }
  return (
    <span className={"inline-flex items-center gap-2 " + className}>
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-butter">
        <Pip mood="wave" size={28} />
      </span>
      <span className="font-display text-[21px] font-extrabold tracking-[-0.03em] text-cocoa">
        tiny<span className="text-peach">table</span>
      </span>
    </span>
  );
}
