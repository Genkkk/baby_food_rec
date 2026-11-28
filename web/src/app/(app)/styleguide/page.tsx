"use client";

import { CookingPotIcon, HeartIcon, MagnifyingGlassIcon, PlusIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { useState } from "react";
import {
  Badge,
  Button,
  Callout,
  Chip,
  Dish,
  EmptyState,
  IconButton,
  List,
  ListItem,
  PageHeader,
  Panel,
  Ring,
  SearchField,
  Section,
  SectionHeader,
  Segmented,
  SelectField,
  Sheet,
  Skeleton,
  Stat,
  Switch,
  TextField,
  useToast,
} from "@/components/ds";

/** v5 "Daylight" living styleguide (docs/product/09-design-v5-daylight.md). */
export default function StyleguidePage() {
  const [seg, setSeg] = useState<"day" | "week">("day");
  const [on, setOn] = useState(true);
  const [chip, setChip] = useState("veg");
  const [sheet, setSheet] = useState(false);
  const toast = useToast();

  return (
    <div>
      <PageHeader overline="Design system v5" title="Daylight" subtitle="Tokens and primitives every screen is built from." />

      <Section>
        <SectionHeader title="Type" />
        <div className="space-y-2">
          <p className="t-display">Sweet potato mash</p>
          <p className="t-title">Good morning, Mia</p>
          <p className="t-headline">Also on the table</p>
          <p className="t-body-strong">Body strong 16</p>
          <p className="t-body text-fg-muted">Body 16, muted. Soft, sweet and iron-friendly when paired with lentils.</p>
          <p className="t-callout text-fg-muted">Callout 15</p>
          <p className="t-footnote text-fg-subtle">Footnote 13 · 10 min prep</p>
        </div>
      </Section>

      <Section>
        <SectionHeader title="Buttons" />
        <div className="flex flex-wrap gap-2">
          <Button icon={<CookingPotIcon weight="bold" />}>How to make it</Button>
          <Button variant="secondary">Swap</Button>
          <Button variant="tonal">Mark served</Button>
          <Button variant="plain">Not now</Button>
          <Button variant="danger">Log a reaction</Button>
          <Button loading>Saving</Button>
          <Button size="sm" variant="secondary" icon={<PlusIcon weight="bold" />}>
            Add
          </Button>
          <IconButton label="Share" variant="secondary">
            <ShareNetworkIcon />
          </IconButton>
          <IconButton label="Save" variant="tonal">
            <HeartIcon weight="fill" />
          </IconButton>
        </div>
      </Section>

      <Section>
        <SectionHeader title="Controls" />
        <div className="space-y-4">
          <Segmented
            label="Range"
            value={seg}
            onChange={setSeg}
            options={[
              { value: "day", label: "Day" },
              { value: "week", label: "Week" },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            {["veg", "fruit", "protein", "grains"].map((c) => (
              <Chip key={c} selected={chip === c} onClick={() => setChip(c)}>
                {c[0].toUpperCase() + c.slice(1)}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Neutral</Badge>
            <Badge tone="brand">Cleared</Badge>
            <Badge tone="warn">Observing</Badge>
            <Badge tone="danger">Reaction</Badge>
            <Badge tone="breakfast">Breakfast</Badge>
            <Badge tone="lunch">Lunch</Badge>
            <Badge tone="snack">Snack</Badge>
            <Badge tone="dinner">Dinner</Badge>
          </div>
          <SearchField label="Search foods" icon={<MagnifyingGlassIcon />} placeholder="Can my baby eat…" />
          <TextField label="Baby's name" hint="Only stored on this device." placeholder="Mia" />
          <TextField label="Birth date" type="date" error="Pick a date in the past." />
          <SelectField label="Units" defaultValue="us">
            <option value="us">US (cups, oz)</option>
            <option value="metric">Metric (g, ml)</option>
          </SelectField>
        </div>
      </Section>

      <Section>
        <SectionHeader title="Lists" action={{ label: "See all", href: "/explore" }} />
        <List>
          <ListItem leading={<Dish recipeId="sweet-potato-puree" size={48} tone="breakfast" />} title="Sweet potato mash" subtitle="Breakfast · 10 min" href="/recipes/sweet-potato-puree" />
          <ListItem title="Reminders" subtitle="Before each meal" trailing={<Switch label="Reminders" checked={on} onChange={setOn} />} />
          <ListItem title="Sign out of this device" destructive onClick={() => toast.show({ message: "Just a demo" })} />
        </List>
      </Section>

      <Section>
        <SectionHeader title="Panels and callouts" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Panel>
            <div className="flex items-center gap-4">
              <Ring value={4 / 9} label="4 of 9 allergens cleared" size={64}>
                <span className="tabular text-[15px] font-semibold">4/9</span>
              </Ring>
              <Stat value="23" label="foods tried" />
            </div>
          </Panel>
          <Panel tone="lunch">
            <div className="flex items-center gap-4">
              <Dish recipeId="sweet-potato-puree" size={72} halo={false} />
              <p className="t-body-strong">Slot tint field</p>
            </div>
          </Panel>
        </div>
        <div className="mt-3 space-y-3">
          <Callout tone="safe" title="Screened for Mia">No honey, no added salt, shapes for 9 months.</Callout>
          <Callout tone="warn" title="Choking hazard">Cut grapes lengthwise into quarters.</Callout>
          <Callout tone="danger" title="Call 911 if you see trouble breathing">Swelling of the lips or face, or repeated vomiting.</Callout>
        </div>
      </Section>

      <Section>
        <SectionHeader title="Feedback" />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setSheet(true)}>
            Open sheet
          </Button>
          <Button variant="secondary" onClick={() => toast.show({ message: "Lunch logged", action: { label: "Undo", onClick: () => {} } })}>
            Show toast
          </Button>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <Skeleton className="h-16 w-16 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
        <EmptyState art={<Dish size={88} />} title="Nothing logged yet" body="Log a meal from Today and it shows up here." action={<Button variant="secondary">Go to Today</Button>} />
      </Section>

      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="How did lunch go?"
        description="Sweet potato mash"
        footer={
          <Button block size="lg" onClick={() => setSheet(false)}>
            Save
          </Button>
        }
      >
        <TextField label="Note" optional placeholder="Loved the texture" />
      </Sheet>
    </div>
  );
}
