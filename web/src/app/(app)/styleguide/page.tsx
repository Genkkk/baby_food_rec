"use client";

import { useState } from "react";
import { Button, IconButton, Card, CardTitle, Chip, Sticker, Segmented, Toggle, ProgressBar, SectionTitle, EmptyState, Stack, Row } from "@/components/ui";
import { SourceBadge, SourceLine } from "@/components/source-badge";
import { SafetyChip } from "@/components/safety/safety-chip";

const VERDICTS = [
  { name: "safe", verdict: { blocked: false, codes: [], messages: [], warnings: [] } },
  { name: "warning", verdict: { blocked: false, codes: [], messages: [], warnings: ["Rice-based: vary grains across the day to keep arsenic intake low (FDA advice)."] } },
  { name: "blocked", verdict: { blocked: true, codes: ["honey_under_12m"], messages: ["Honey is off the table before 12 months (infant botulism risk)."], warnings: [] } },
];

export default function StyleguidePage() {
  const [units, setUnits] = useState<"us" | "metric">("us");
  const [nudges, setNudges] = useState(true);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-[30px] font-extrabold tracking-tight">Tiny Table styleguide</h1>
        <p className="text-[13px] text-cocoa-soft">Design tokens and primitives on one page. Dev-only, noindex.</p>
      </header>

      <section>
        <SectionTitle>Palette</SectionTitle>
        <Card className="p-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {[
              ["cream", "bg-cream"], ["cream-deep", "bg-cream-deep"], ["paper", "bg-paper"],
              ["peach", "bg-peach"], ["peach-soft", "bg-peach-soft"], ["butter", "bg-butter"],
              ["butter-soft", "bg-butter-soft"], ["mint", "bg-mint"], ["mint-soft", "bg-mint-soft"],
              ["sky", "bg-sky"], ["sky-soft", "bg-sky-soft"], ["berry", "bg-berry"],
              ["berry-soft", "bg-berry-soft"], ["lilac", "bg-lilac"], ["lilac-soft", "bg-lilac-soft"],
              ["cocoa", "bg-cocoa"], ["cocoa-soft", "bg-cocoa-soft"], ["line", "bg-line"],
            ].map(([name, cls]) => (
              <div key={name} className="space-y-1">
                <div className={"h-12 rounded-xl border-2 border-line " + cls} />
                <div className="nums text-center text-[11px] text-cocoa-soft">{name}</div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section>
        <SectionTitle>Buttons</SectionTitle>
        <Card className="space-y-3 p-4">
          <Row>
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="mint">Mint</Button>
            <Button variant="berry">Berry</Button>
            <Button variant="lilac">Lilac</Button>
          </Row>
          <Row>
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
            <IconButton label="Example"><span aria-hidden>♥</span></IconButton>
          </Row>
        </Card>
      </section>

      <section>
        <SectionTitle>Chips, stickers, badges</SectionTitle>
        <Card className="space-y-3 p-4">
          <Row>
            <Chip tone="paper">Neutral</Chip>
            <Chip tone="peach">Iron-rich</Chip>
            <Chip tone="butter">Heads-up</Chip>
            <Chip tone="mint">Safe</Chip>
            <Chip tone="sky">15 min</Chip>
            <Chip tone="berry">Avoid</Chip>
            <Chip tone="lilac">First taste</Chip>
          </Row>
          <Row>
            <Sticker tone="butter" rotate={-3}>Stage 2</Sticker>
            <Sticker tone="lilac" rotate={2}>First peanut taste</Sticker>
            <Sticker tone="mint" rotate={-2}>Cleared</Sticker>
          </Row>
          <Row>
            <SourceBadge source="AAP" />
            <SourceBadge source="NHS" />
            <SourceBadge source="FDA" />
            <SourceBadge source="WHO" />
            <SourceBadge source="LEAP" />
            <SourceBadge source="USDA" />
          </Row>
          <SourceLine sources={["WHO", "AAP"]}>Solids start around 6 months.</SourceLine>
        </Card>
      </section>

      <section>
        <SectionTitle>Safety chips (engine verdicts, verbatim)</SectionTitle>
        <Card className="p-4">
          <Row>
            {VERDICTS.map((v) => (
              <SafetyChip key={v.name} verdict={{ ...v.verdict }} />
            ))}
          </Row>
        </Card>
      </section>

      <section>
        <SectionTitle>Controls</SectionTitle>
        <Card className="space-y-4 p-4">
          <Segmented
            ariaLabel="Units"
            options={[{ value: "us", label: "US cups" }, { value: "metric", label: "Metric" }]}
            value={units}
            onChange={(v) => setUnits(v as "us" | "metric")}
          />
          <Toggle checked={nudges} onChange={setNudges} label="Mealtime nudges" hint="A gentle note when a meal window opens" />
          <ProgressBar value={0.6} label="Steps" />
        </Card>
      </section>

      <section>
        <SectionTitle>Empty state</SectionTitle>
        <EmptyState title="Nothing logged" body="Days without logs show what to do next, never a blank page." />
      </section>

      <section>
        <SectionTitle>Typography</SectionTitle>
        <Card className="space-y-2 p-4">
          <p className="font-display text-[38px] font-extrabold leading-tight tracking-tight">38 Baloo display</p>
          <p className="font-display text-[24px] font-bold">24 Baloo bold</p>
          <p className="text-[17px] font-bold">17 Nunito bold</p>
          <p className="text-[15px] leading-relaxed">15 Nunito body — the reading size for paragraphs and steps.</p>
          <p className="text-[13px] text-cocoa-soft">13 Nunito secondary</p>
          <p className="text-[12px] text-cocoa-faint">12 Nunito caption</p>
        </Card>
      </section>
    </div>
  );
}
