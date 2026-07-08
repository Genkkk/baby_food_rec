"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Plus, X } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Multi-value tag picker with autocomplete + free-text confirmation.
 *
 * Used 4× in `<ProfileEdit>` (confirmed / avoidance / liked / disliked) to
 * edit allergen + preference lists. Behavior:
 *   - As the user types, suggestions are filtered from `suggestions` (case-
 *     insensitive substring match), already-selected values excluded.
 *   - Enter or comma confirms the current input — free-text allowed, so a
 *     value not present in `suggestions` (e.g. the allergen group "坚果") can
 *     still be added. Empty/whitespace input is ignored. Duplicates (case-
 *     insensitive) are silently dropped.
 *   - Clicking a suggestion confirms it.
 *   - Each chip is a ≥44px tap target with an embedded × to remove.
 *
 * The picker is presentational — it owns only the input + dropdown state;
 * the selected list lives in the parent (controlled via `value`/`onChange`).
 *
 * Visual vocabulary matches the create-baby-form: warm chips in muted/primary
 * tones, rounded-xl, soft shadow ring; the dropdown reads as a floating card.
 */
export interface TagPickerProps {
  value: string[];
  onChange: (next: string[]) => void;
  suggestions: string[];
  placeholder?: string;
  /**
   * Optional accessible label — rendered as a visible label above the input
   * when provided (the four profile pickers pass section labels themselves
   * and skip this, but it's here for reuse outside profile-edit).
   */
  label?: string;
  /** Hint shown under the input when the chip row is empty. */
  hint?: string;
}

export function TagPicker({
  value,
  onChange,
  suggestions,
  placeholder = "输入后回车添加",
  label,
  hint,
}: TagPickerProps) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Lower-cased set of already-selected values for O(1) dup detection + the
  // "exclude already-selected" filter.
  const selectedLower = useMemo(
    () => new Set(value.map((v) => v.toLowerCase())),
    [value],
  );

  const filtered = useMemo(() => {
    const q = input.trim().toLowerCase();
    // De-dupe suggestions defensively (the backend list is unique today, but
    // TagPicker shouldn't blow up if a future caller passes duplicates).
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of suggestions) {
      const lower = s.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      if (selectedLower.has(lower)) continue;
      if (q && !lower.includes(q)) continue;
      out.push(s);
      if (out.length >= 8) break;
    }
    return out;
  }, [suggestions, input, selectedLower]);

  // Clamp activeIndex whenever the filtered list changes so it never points
  // past the end (e.g. after typing narrows the list).
  useEffect(() => {
    setActiveIndex(filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0);
  }, [filtered.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close the dropdown on outside tap. Focus inside reopens it.
  useEffect(() => {
    if (!open) return;
    function onDocPointerDown(e: PointerEvent) {
      if (!rootRef.current) return;
      if (rootRef.current.contains(e.target as Node)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onDocPointerDown);
    return () => document.removeEventListener("pointerdown", onDocPointerDown);
  }, [open]);

  const commit = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      // Case-insensitive dedupe so "鸡蛋" can't be added twice as "鸡蛋" / " 鸡蛋 ".
      if (selectedLower.has(trimmed.toLowerCase())) {
        setInput("");
        return;
      }
      onChange([...value, trimmed]);
      setInput("");
      // Keep focus in the input so a rapid sequence of tags can be typed.
      // setTimeout 0 so the controlled setInput re-render settles first.
      window.setTimeout(() => inputRef.current?.focus(), 0);
    },
    [value, onChange, selectedLower],
  );

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      const trimmed = input.trim();
      if (!trimmed) {
        // Empty/whitespace input — don't commit anything (not even a highlighted
        // suggestion, since the user has nothing to confirm). Just clear + close.
        setInput("");
        setOpen(false);
        return;
      }
      // If a suggestion is highlighted AND the input matches the start of a
      // suggestion (i.e. the user is actively filtering), prefer the highlighted
      // one — that's the "type 鸡 + Enter adds 鸡蛋" affordance. Otherwise commit
      // the raw input (free-text: e.g. "坚果" not in the suggestion list).
      if (open && filtered.length > 0) {
        commit(filtered[activeIndex]);
      } else {
        commit(input);
      }
      return;
    }
    if (e.key === ",") {
      // Comma is the explicit free-text delimiter — always commits raw input,
      // ignoring the highlighted suggestion. (Comma can't appear in a value
      // anyway, so it's a safe delimiter.) Empty input still ignored.
      e.preventDefault();
      if (input.trim()) commit(input);
      return;
    }
    if (e.key === "Backspace" && input === "" && value.length > 0) {
      // Backspace on an empty input removes the last chip — the universal
      // tag-input idiom. macOS delete-key behavior matches backspace here.
      e.preventDefault();
      onChange(value.slice(0, -1));
      return;
    }
    if (e.key === "ArrowDown" && filtered.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (i + 1) % filtered.length);
      return;
    }
    if (e.key === "ArrowUp" && filtered.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length);
      return;
    }
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    }
  }

  function removeAt(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  return (
    <div ref={rootRef} className="relative flex flex-col gap-2">
      {label && (
        <span className="text-[0.95rem] font-medium text-foreground">
          {label}
        </span>
      )}

      {/* Chips row + input — wraps on overflow. The whole row reads as one
          input surface (border + bg + rounded-xl) so it visually matches the
          other text fields on the page. */}
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex min-h-13 cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-input bg-background px-2.5 py-2 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30"
      >
        {value.map((tag, idx) => (
          <Chip key={`${tag}-${idx}`} label={tag} onRemove={() => removeAt(idx)} />
        ))}

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={value.length === 0 ? placeholder : ""}
          aria-label={label || placeholder}
          aria-autocomplete="list"
          aria-expanded={open && filtered.length > 0}
          aria-controls="tag-picker-listbox"
          role="combobox"
          className="min-w-[7rem] flex-1 bg-transparent py-1.5 text-[0.95rem] text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>

      {hint && value.length === 0 && (
        <p className="text-xs text-muted-foreground">{hint}</p>
      )}

      {/* Autocomplete dropdown — soft floating card, mobile-friendly targets. */}
      {open && filtered.length > 0 && (
        <ul
          id="tag-picker-listbox"
          role="listbox"
          className="absolute top-full left-0 z-30 mt-1 max-h-60 w-full overflow-auto rounded-2xl border border-border bg-card py-1 shadow-[0_14px_40px_-12px_rgba(28,25,23,0.22)] ring-1 ring-foreground/5"
        >
          {filtered.map((s, i) => {
            const active = i === activeIndex;
            return (
              <li key={s} role="option" aria-selected={active}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => commit(s)}
                  className={cn(
                    "flex h-11 w-full items-center justify-between gap-2 px-3.5 text-left text-sm transition-colors",
                    active
                      ? "bg-primary/10 text-foreground"
                      : "text-foreground/85 hover:bg-muted",
                  )}
                >
                  <span className="truncate">{s}</span>
                  {active && (
                    <Plus
                      className="size-4 shrink-0 text-primary"
                      strokeWidth={2.4}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Removable chip — the embedded × button is a ≥44px tap target. The hit
 *  area extends invisibly beyond the compact visual chip via negative margins
 *  (`-m-2` cancels the extra `min-h/min-w-11` layout footprint), so the chip
 *  stays the same visual size while the tappable area meets the ≥44px rule. */
function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-primary/10 py-1 pr-1 pl-3 text-sm font-medium text-primary">
      <span className="max-w-[12rem] truncate">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`移除 ${label}`}
        className="group -m-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full active:translate-y-px"
      >
        {/* Inner span = the compact visual circle; hover styles are tied to the
            outer button via group-hover so the full 44px area gives feedback. */}
        <span className="inline-flex size-7 items-center justify-center rounded-full text-primary/70 transition-colors group-hover:bg-primary/15 group-hover:text-primary">
          <X className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
        </span>
      </button>
    </span>
  );
}
