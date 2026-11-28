"use client";

import { useState } from "react";
import {
  Button,
  IconButton,
  Card,
  Chip,
  Sticker,
  Segmented,
  Toggle,
  ProgressBar,
  SectionTitle,
  PageTitle,
  Kicker,
  Group,
  EmptyState,
  Row,
  Plate,
  Ring,
} from "@/components/ui";
import { MealArt } from "@/components/food-art/meal-art";
import { FoodArt } from "@/components/food-art/food-art";
import { SourceBadge, SourceLine } from "@/components/source-badge";
import { SafetyChip } from "@/components/safety/safety-chip";
import { GroupSection, SettingsRow } from "@/components/profile/settings-row";
import { Bell, Lock, Utensils } from "lucide-react";

const VERDICTS = [
  { name: "safe", verdict: { blocked: false, codes: [], messages: [], warnings: [] } },
  { name: "warning", verdict: { blocked: false, codes: [], messages: [], warnings: ["Rice-based: vary grains across the day to keep arsenic intake low (FDA advice)."] } },
  { name: "blocked", verdict: { blocked: true, codes: ["honey_under_12m"], messages: ["Honey is off the table before 12 months (infant botulism risk)."], warnings: [] } },
];

const SWATCHES: [string, string, string][] = [
  ["oat", "bg-oat", "#F5EEE3"],
  ["paper", "bg-paper", "#FFFBF5"],
  ["cream-deep", "bg-cream-deep", "#ECE2D3"],
  ["ink", "bg-ink", "#2A1D17"],
  ["persimmon", "bg-peach", "#CC4B1E"],
  ["saffron", "bg-butter", "#F2B43C"],
  ["sage", "bg-mint", "#8CC5A0"],
  ["plum", "bg-plum", "#46325F"],
  ["lilac", "bg-lilac", "#B9A6E8"],
  ["sky", "bg-sky", "#9CCBEA"],
  ["berry", "bg-berry", "#C73A52"],
  ["line", "bg-line", "9% ink"],
];

export default function StyleguidePage() {
  const [units, setUnits] = useState<"us" | "metric">("us");
  const [nudges, setNudges] = useState(true);
  return (
    <div className="pb-8">
      <PageTitle kicker="v4 · Kitchen Table" sub="Tokens and primitives on one page. Dev-only, noindex.">
        Styleguide
      </PageTitle>

      <SectionTitle>Palette</SectionTitle>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {SWATCHES.map(([name, cls, hex]) => (
          <div key={name}>
            <div className={"h-16 rounded-[18px] ring-1 ring-line " + cls} />
            <p className="mt-1.5 text-[13px] font-semibold text-cocoa">{name}</p>
            <p className="nums text-[12px] text-cocoa-faint">{hex}</p>
          </div>
        ))}
      </div>

      <SectionTitle>Slot placemats + plates</SectionTitle>
      <div className="grid grid-cols-2 gap-2.5">
        {(
          [
            ["Breakfast", "bg-butter text-ink", "butter", "banana-pancakes-toddler"],
            ["Lunch", "bg-peach text-white", "peach", "salmon-sweet-potato-blw"],
            ["Snack", "bg-mint text-ink", "mint", "avocado-banana-smash"],
            ["Dinner", "bg-plum text-cream", "plum", "lentil-veggie-dahl"],
          ] as const
        ).map(([label, cls, tone, recipe]) => (
          <div key={label} className={"relative h-36 overflow-hidden rounded-[24px] p-4 " + cls}>
            <p className="font-display text-[17px] font-bold">{label}</p>
            <Plate size={112} tone={tone} className="absolute -bottom-5 -right-5">
              <MealArt recipeId={recipe} size={88} />
            </Plate>
          </div>
        ))}
      </div>
      <Row className="mt-4" gap="gap-4">
        <Plate size={56}>
          <FoodArt id="banana" size={36} />
        </Plate>
        <Plate size={80} tone="peach">
          <FoodArt id="strawberry" size={52} />
        </Plate>
        <Plate size={80} empty />
      </Row>

      <SectionTitle>Rings</SectionTitle>
      <Row gap="gap-6">
        <Ring size={120} stroke={12} value={0.62} label="62% of the week logged">
          <span className="nums font-display text-[28px] font-extrabold leading-none">62%</span>
          <span className="text-[12px] text-cocoa-faint">week</span>
        </Ring>
        <Ring
          size={120}
          stroke={12}
          label="Allergens: 3 cleared, 1 observing, 5 untried"
          segments={[
            ...Array.from({ length: 3 }, () => ({ color: "var(--color-mint-deep)" })),
            { color: "var(--color-butter)" },
            ...Array.from({ length: 5 }, () => ({ color: "rgba(42,29,23,0.1)" })),
          ]}
        >
          <span className="nums font-display text-[28px] font-extrabold leading-none">3/9</span>
        </Ring>
      </Row>

      <SectionTitle>Buttons</SectionTitle>
      <Card className="space-y-3 p-4">
        <Row>
          <Button>Primary</Button>
          <Button variant="ink">Ink</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
        </Row>
        <Row>
          <Button variant="mint">Mint</Button>
          <Button variant="berry">Berry</Button>
          <Button variant="lilac">Lilac</Button>
        </Row>
        <Row>
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <IconButton label="Example">
            <span aria-hidden>♥</span>
          </IconButton>
        </Row>
      </Card>

      <SectionTitle>Chips, labels, badges</SectionTitle>
      <Card className="space-y-3 p-4">
        <Row>
          <Chip tone="paper">Neutral</Chip>
          <Chip tone="cocoa">Ink</Chip>
          <Chip tone="peach">Iron-rich</Chip>
          <Chip tone="butter">Heads-up</Chip>
          <Chip tone="mint">Safe</Chip>
          <Chip tone="sky">15 min</Chip>
          <Chip tone="berry">Avoid</Chip>
          <Chip tone="plum">Pro</Chip>
        </Row>
        <Row>
          <Sticker tone="butter">Stage 2</Sticker>
          <Sticker tone="lilac">First peanut taste</Sticker>
          <Sticker tone="mint">Cleared</Sticker>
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

      <SectionTitle>Safety chips (engine verdicts, verbatim)</SectionTitle>
      <Row>
        {VERDICTS.map((v) => (
          <SafetyChip key={v.name} verdict={{ ...v.verdict }} />
        ))}
      </Row>

      <SectionTitle>Inset-grouped list</SectionTitle>
      <GroupSection title="Settings" footer="Rows show the current value and open a sheet.">
        <SettingsRow icon={<Utensils />} iconTone="peach" label="Feeding approach" value="A bit of both" onClick={() => undefined} />
        <SettingsRow icon={<Bell />} iconTone="butter" label="Reminders" value="Lunch" onClick={() => undefined} />
        <SettingsRow icon={<Lock />} label="Privacy policy" href="/privacy" />
      </GroupSection>
      <Group className="mt-4">
        <div className="px-4 py-3 text-[15px]">A bare Group row</div>
        <div className="px-4 py-3 text-[15px]">Another row</div>
      </Group>

      <SectionTitle>Controls</SectionTitle>
      <Card className="space-y-4 p-4">
        <Segmented
          ariaLabel="Units"
          options={[
            { value: "us", label: "US cups" },
            { value: "metric", label: "Metric" },
          ]}
          value={units}
          onChange={(v) => setUnits(v as "us" | "metric")}
        />
        <Toggle checked={nudges} onChange={setNudges} label="Mealtime nudges" hint="A gentle note when a meal window opens" />
        <ProgressBar value={0.6} label="Steps" />
      </Card>

      <SectionTitle>Surfaces</SectionTitle>
      <div className="grid grid-cols-2 gap-2.5">
        <Card className="p-4 text-[14px]">paper</Card>
        <Card tone="creamDeep" className="p-4 text-[14px]">creamDeep</Card>
        <Card tone="mint" className="p-4 text-[14px] text-mint-deep">mint</Card>
        <Card tone="ink" className="p-4 text-[14px]">ink</Card>
      </div>

      <SectionTitle>Empty state</SectionTitle>
      <EmptyState title="Nothing logged" body="Days without logs show what to do next, never a blank page." />

      <SectionTitle>Typography</SectionTitle>
      <div className="space-y-2">
        <Kicker>Kicker · 12 / 700 / +0.08em</Kicker>
        <p className="font-display text-[40px] font-extrabold leading-none tracking-[-0.03em]">40 Bricolage</p>
        <p className="font-display text-[32px] font-extrabold leading-tight">32 Bricolage</p>
        <p className="font-display text-[24px] font-bold">24 Bricolage bold</p>
        <p className="font-display text-[19px] font-bold">19 Bricolage bold</p>
        <p className="text-[16px] leading-relaxed">16 Figtree body: the reading size for paragraphs and steps.</p>
        <p className="text-[14px] text-cocoa-soft">14 Figtree secondary</p>
        <p className="text-[12px] text-cocoa-faint">12 Figtree caption</p>
      </div>
    </div>
  );
}
