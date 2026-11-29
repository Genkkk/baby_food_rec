import type { ReactNode } from "react";
import { PageHeader, Panel, Section, SectionHeader, Stat, EmptyState, cn } from "@/components/ds";
import { EVENT_LABELS, type AdoptionRow, type Dashboard, type DayRow, type Rate } from "@/lib/server/analytics";

/**
 * Owner usage dashboard (server component, v5 Daylight). Pure presentation of
 * `Dashboard` from lib/server/analytics.ts; no client JS, no chart library.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function shortDay(day: string): string {
  return MONTHS[Number(day.slice(5, 7)) - 1] + " " + Number(day.slice(8, 10));
}

export function pct(x: number | null, digits = 0): string {
  if (x === null || !Number.isFinite(x)) return "n/a";
  return (x * 100).toFixed(digits) + "%";
}

const nf = new Intl.NumberFormat("en-US");
const n = (v: number) => nf.format(v);

export function AnalyticsDashboard({ data, backend }: { data: Dashboard; backend: "redis" | "file" }) {
  const empty = data.totalDevices === 0 && Object.keys(data.eventTotals).length === 0;
  const newToday = data.days[data.days.length - 1]?.new ?? 0;
  return (
    <div className="min-h-dvh bg-canvas">
      <main id="main" className="mx-auto w-full max-w-[1040px] px-5 pb-16 pt-6 md:px-8 md:pt-10">
        <PageHeader
          overline={"Owner dashboard · " + (backend === "redis" ? "Redis" : "local file") + " · days in " + data.timeZone}
          title="Usage"
          subtitle={"Anonymous device counts for the last " + data.windowDays + " days, through " + shortDay(data.today) + "."}
        />

        {empty ? (
          <Panel className="mb-6">
            <EmptyState
              title="No events yet"
              body="Open TinyTable in another tab and use it for a minute. Events arrive in batches every few seconds; refresh this page to see them."
              className="py-8"
            />
          </Panel>
        ) : null}

        <Panel padded={false} className="overflow-hidden">
          <div className="-mb-px -mr-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { value: n(data.totalDevices), label: "Total devices" },
            { value: n(newToday), label: "New today" },
            { value: n(data.dau), label: "Active today" },
            { value: n(data.wau), label: "Active, 7 days" },
            { value: n(data.mau), label: "Active, 30 days" },
            { value: pct(data.stickiness), label: "Stickiness (DAU/MAU)" },
          ].map((s) => (
            <Stat key={s.label} value={s.value} label={s.label} className="border-b border-r border-hairline p-4 md:p-5" />
          ))}
          </div>
        </Panel>

        <Section>
          <SectionHeader title="Daily active devices" description="Darker part of each bar: devices seen for the first time that day." />
          <Panel>
            <Bars
              days={data.days}
              value={(d) => d.active}
              part={(d) => d.new}
              label={(d) => shortDay(d.day) + ": " + d.active + " active, " + d.new + " new"}
              barClass="bg-brand/30"
              partClass="bg-brand"
              summary={"Daily active devices, last " + data.windowDays + " days"}
            />
          </Panel>
        </Section>

        <Section>
          <SectionHeader title="Events per day" description={n(sum(data.days.map((d) => d.events))) + " events in " + data.windowDays + " days"} />
          <Panel>
            <Bars
              days={data.days}
              value={(d) => d.events}
              label={(d) => shortDay(d.day) + ": " + d.events + " events"}
              barClass="bg-info/60"
              summary={"Events per day, last " + data.windowDays + " days"}
            />
          </Panel>
        </Section>

        <Section>
          <SectionHeader title="Retention by install week" description="Share of new devices that came back exactly 1, 7 and 30 days after their first day." />
          <Panel padded={false} className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead>
                <tr className="t-footnote text-fg-subtle">
                  <Th>Install week</Th>
                  <Th align="right">New devices</Th>
                  <Th align="right">Day 1</Th>
                  <Th align="right">Day 7</Th>
                  <Th align="right">Day 30</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {data.cohorts.map((c) => (
                  <tr key={c.start} className="t-callout">
                    <Td>
                      {shortDay(c.start)} to {shortDay(c.end)}
                    </Td>
                    <Td align="right">{n(c.size)}</Td>
                    <RateCell r={c.d1} />
                    <RateCell r={c.d7} />
                    <RateCell r={c.d30} />
                  </tr>
                ))}
                <tr className="t-callout bg-sunken/60 font-semibold">
                  <Td>All weeks</Td>
                  <Td align="right">{n(sum(data.cohorts.map((c) => c.size)))}</Td>
                  <RateCell r={data.cohortTotal.d1} />
                  <RateCell r={data.cohortTotal.d7} />
                  <RateCell r={data.cohortTotal.d30} />
                </tr>
              </tbody>
            </table>
          </Panel>
        </Section>

        <div className="grid gap-x-6 md:grid-cols-2">
          <Section>
            <SectionHeader title="Onboarding" description={"Devices in the last " + data.windowDays + " days"} />
            <Panel>
              <div className="grid grid-cols-3 gap-4">
                <Stat value={n(data.onboarding.started)} label="Started" />
                <Stat value={n(data.onboarding.completed)} label="Completed" />
                <Stat value={pct(data.onboarding.rate)} label="Conversion" />
              </div>
              <Meter share={data.onboarding.rate ?? 0} className="mt-4" label="Onboarding conversion" />
            </Panel>
          </Section>
          <Section>
            <SectionHeader title="Installed app (PWA)" description={"Last " + data.windowDays + " days"} />
            <Panel>
              <div className="grid grid-cols-3 gap-4">
                <Stat value={n(data.pwa.installs)} label="Installs accepted" />
                <Stat value={n(data.pwa.standaloneDevices)} label="Devices opening it" />
                <Stat value={n(data.pwa.standaloneOpens)} label="Opens from home screen" />
              </div>
            </Panel>
          </Section>
        </div>

        <Section>
          <SectionHeader title="Paid-version signals" description="Features that used to be Pro: share of 30-day active devices that used each one." />
          <Panel tone="brand" padded={false}>
            <AdoptionList rows={data.paidSignals} meterClass="bg-brand" trackClass="bg-surface/70" />
          </Panel>
        </Section>

        <Section>
          <SectionHeader title="Feature adoption" description="Share of 30-day active devices that used each feature at least once." />
          <Panel padded={false}>
            <AdoptionList rows={data.adoption} meterClass="bg-brand" trackClass="bg-sunken" />
          </Panel>
        </Section>

        <Section>
          <SectionHeader title="All events" description={"Totals for the last " + data.windowDays + " days"} />
          <Panel padded={false}>
            <ul className="grid divide-y divide-hairline sm:grid-cols-2 sm:divide-y-0">
              {Object.entries(data.eventTotals)
                .filter(([k]) => !k.includes(":"))
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => (
                  <li key={k} className="flex min-h-12 items-center justify-between gap-3 border-hairline px-4 py-2 sm:border-b">
                    <span className="min-w-0">
                      <span className="t-callout block text-fg">{EVENT_LABELS[k] ?? k}</span>
                      <code className="t-caption text-fg-subtle">{k}</code>
                    </span>
                    <span className="tabular t-body-strong text-fg">{n(v)}</span>
                  </li>
                ))}
              {Object.keys(data.eventTotals).length === 0 ? <li className="t-callout px-4 py-4 text-fg-subtle">Nothing recorded in this window.</li> : null}
            </ul>
          </Panel>
        </Section>

        <p className="t-footnote mt-10 text-fg-subtle">
          Devices are random ids stored in each browser, so one parent on two phones counts twice and clearing site data starts a new device. Generated{" "}
          {data.generatedAt.slice(0, 16).replace("T", " ")} UTC. JSON: /api/events?key=…
        </p>
      </main>
    </div>
  );
}

function sum(xs: number[]): number {
  return xs.reduce((s, x) => s + x, 0);
}

function Th({ children, align }: { children: ReactNode; align?: "right" }) {
  return <th className={cn("px-4 pb-2 pt-4 font-medium", align === "right" && "text-right")}>{children}</th>;
}

function Td({ children, align }: { children: ReactNode; align?: "right" }) {
  return <td className={cn("tabular px-4 py-3 text-fg", align === "right" && "text-right")}>{children}</td>;
}

function RateCell({ r }: { r: Rate }) {
  return (
    <td className="tabular px-4 py-3 text-right">
      {r.rate === null ? (
        <span className="text-fg-subtle">Too early</span>
      ) : (
        <span className="text-fg" title={r.retained + " of " + r.eligible}>
          {pct(r.rate)}
        </span>
      )}
    </td>
  );
}

function Meter({ share, className, label, meterClass = "bg-brand", trackClass = "bg-sunken" }: { share: number; className?: string; label: string; meterClass?: string; trackClass?: string }) {
  const v = Math.max(0, Math.min(1, share));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} className={cn("h-2 w-full overflow-hidden rounded-full", trackClass, className)}>
      <div className={cn("h-full rounded-full", meterClass)} style={{ width: (v * 100).toFixed(1) + "%" }} />
    </div>
  );
}

function AdoptionList({ rows, meterClass, trackClass }: { rows: AdoptionRow[]; meterClass: string; trackClass: string }) {
  return (
    <ul className="divide-y divide-hairline">
      {rows.map((r) => (
        <li key={r.id} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_7rem]">
          <span className="min-w-0">
            <span className="t-body-strong block text-fg">{r.label}</span>
            <code className="t-caption block truncate text-fg-subtle">{r.events.join(", ")}</code>
          </span>
          <Meter share={r.share} label={r.label + " adoption"} meterClass={meterClass} trackClass={trackClass} className="col-span-2 row-start-2 md:col-span-1 md:row-start-1 md:col-start-2" />
          <span className="tabular t-callout text-right text-fg md:col-start-3 md:row-start-1">
            <span className="font-semibold">{pct(r.share)}</span> <span className="text-fg-subtle">· {n(r.devices)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Bars({
  days,
  value,
  part,
  label,
  barClass,
  partClass,
  summary,
}: {
  days: DayRow[];
  value: (d: DayRow) => number;
  part?: (d: DayRow) => number;
  label: (d: DayRow) => string;
  barClass: string;
  partClass?: string;
  summary: string;
}) {
  const max = Math.max(1, ...days.map(value));
  const peak = days.reduce((best, d) => (value(d) > value(best) ? d : best), days[0]);
  return (
    <figure>
      <div className="flex items-baseline justify-between">
        <p className="t-footnote text-fg-subtle">
          Peak <span className="tabular font-semibold text-fg">{n(value(peak))}</span> on {shortDay(peak.day)}
        </p>
        <p className="t-footnote text-fg-subtle">
          Today <span className="tabular font-semibold text-fg">{n(value(days[days.length - 1]))}</span>
        </p>
      </div>
      <div role="img" aria-label={summary + ". Peak " + value(peak) + " on " + shortDay(peak.day) + "."} className="mt-3 flex h-40 items-end gap-[2px] border-b border-hairline md:gap-1">
        {days.map((d) => {
          const v = value(d);
          const p = part ? Math.min(part(d), v) : 0;
          return (
            <div key={d.day} title={label(d)} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              {v > 0 ? (
                <div className={cn("flex w-full flex-col justify-end overflow-hidden rounded-t-[3px] transition-opacity group-hover:opacity-80", barClass)} style={{ height: Math.max(2, (v / max) * 100) + "%" }}>
                  {p > 0 ? <div className={cn("w-full", partClass)} style={{ height: (p / v) * 100 + "%" }} /> : null}
                </div>
              ) : (
                <div className="h-[2px] w-full rounded-full bg-sunken" />
              )}
            </div>
          );
        })}
      </div>
      <div className="t-caption mt-1.5 flex justify-between text-fg-subtle" aria-hidden>
        {days
          .filter((_, i) => i % 7 === (days.length - 1) % 7)
          .map((d) => (
            <span key={d.day} className="tabular">
              {shortDay(d.day)}
            </span>
          ))}
      </div>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  );
}
