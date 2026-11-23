"use client";

/**
 * Units picker (onboarding step 3 + Me, brief §4.8/§4.7).
 */

import { Segmented } from "@/components/ui/controls";
import type { BabyProfile } from "@/lib/domain/types";

export function UnitsPicker({
  value,
  onChange,
}: {
  value: BabyProfile["units"];
  onChange: (next: BabyProfile["units"]) => void;
}) {
  return (
    <div>
      <Segmented
        ariaLabel="Units"
        value={value}
        onChange={onChange}
        options={[
          { value: "us", label: "US cups & spoons" },
          { value: "metric", label: "Metric g & ml" },
        ]}
      />
      <p className="mt-1.5 text-[12px] text-cocoa-faint">Recipes show both either way — this just sets the big number.</p>
    </div>
  );
}
