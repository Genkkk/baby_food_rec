import type { ReactNode } from "react";
import { SourceBadge } from "@/components/source-badge";

/**
 * The privacy policy, written for a tired parent rather than a lawyer:
 * what stays on the phone, what leaves it and why, and how to delete it.
 * Keep every claim in step with the code (lib/track.ts, lib/app-state.tsx,
 * lib/share-store.ts, lib/backup.ts) — this page is the contract.
 */

function H({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="mt-12 scroll-mt-6 border-t border-line-strong pt-6 font-display text-[24px] font-bold leading-tight tracking-[-0.02em] text-cocoa">
      <a href={"#" + id} className="no-underline hover:text-peach-deep">
        {children}
      </a>
    </h2>
  );
}

export function PrivacyPolicy({ updatedAt = "November 28, 2026" }: { updatedAt?: string }) {
  return (
    <article className="max-w-[68ch] text-[16px] leading-relaxed text-cocoa-soft [&_code]:rounded-md [&_code]:bg-cream-deep [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[14px] [&_code]:text-cocoa [&_p]:mt-3 [&_strong]:text-cocoa">
      <p className="kicker text-cocoa-faint">Last updated {updatedAt}</p>

      <div className="mt-6 rounded-[28px] bg-ink p-6 text-[#e6d9c9] [&_p]:mt-0">
        <p className="font-display text-[22px] font-bold text-butter">The short version</p>
        <p className="mt-2 text-[17px] leading-relaxed">
          There is no account. Everything about your baby — profile, plans, meal logs, allergen history, pantry,
          stickers — lives in your phone&apos;s browser storage and nowhere else. Our server only sees what a
          planning or chat request needs, for a moment, to do its job. We do not advertise, we do not sell data, and
          the only analytics we run is cookieless. You can delete everything with one tap.
        </p>
      </div>

      <H id="on-your-phone">1. What stays on your phone</H>
      <p>
        TinyTable stores a single document in your browser&apos;s <code>localStorage</code> (keys starting with{" "}
        <code>tinytable.</code>): your baby&apos;s optional first name and birthday, feeding approach, diet style,
        allergen avoid list, the meals Pip learned they love or refuse, daily plans, meal logs and reactions, the
        allergen map, your pantry list, streak stickers, reminder and daycare settings, and your Pro status. Siblings
        are kept as separate documents. Backups you export are encrypted with a passphrase you choose (AES-GCM);
        we never see it.
      </p>
      <p>
        This data never leaves the device on its own. Clearing the browser&apos;s site data for TinyTable, or tapping{" "}
        <strong>Me → Clear all my data</strong>, deletes it permanently — there is no server copy to restore from
        unless you saved an encrypted backup.
      </p>

      <H id="what-we-receive">2. What our server receives, and why</H>
      <ul className="mt-3 list-disc space-y-2.5 pl-5 marker:text-peach">
        <li>
          <strong>Planning</strong> (<code>/api/plan</code>): your baby&apos;s profile, the last planned/served meals,
          allergen exposures and pantry — so the safety engine can screen every recipe for your baby&apos;s exact age
          and allergies. Nothing is stored beyond a per-day counter.
        </li>
        <li>
          <strong>Talking to Pip</strong> (<code>/api/agent</code>): the sentence you type plus the same context. When a
          language-model key is configured, that text is sent to our model provider (DeepSeek) to{" "}
          <em>understand the request</em>; the model never chooses meals and never alters safety notes. Without a key a
          keyword parser runs on our server and nothing is forwarded.
        </li>
        <li>
          <strong>Share links</strong> (<code>/api/share</code>): a snapshot of one or two days of meals, your baby&apos;s
          first name if you set one, and nothing else — no birthday, no allergies, no logs. It is stored for 7 days and
          anyone with the link can read it. Allergen details are deliberately never included.
        </li>
        <li>
          <strong>Payments</strong>: handled by Stripe. We never see card numbers. We store a random device id with your
          plan and expiry so Pro unlocks across sessions on that device.
        </li>
        <li>
          <strong>Counters</strong> (<code>/api/events</code>): an event name (like <code>meal_logged</code>) and a
          random device id — never a name, birthday, food or log.
        </li>
      </ul>
      <p>
      These small server records (counters, share snapshots, quota, entitlements) live in a Redis store in Vercel&apos;s
      US region and expire on their own (shares after 7 days).
      </p>

      <H id="children">3. Children&apos;s privacy</H>
      <p>
        TinyTable is operated by a parent or legal guardian, who confirms this at onboarding before any profile is
        created. We ask only for an optional first name and a birthday; there are no accounts, no photos, no location,
        no contacts, no health records. The service provides educational information, not medical advice, and every
        safety message cites its source.{" "}
        <SourceBadge source="AAP" /> <SourceBadge source="CDC" />
      </p>

      <H id="analytics">4. Analytics</H>
      <p>
        We use <strong>Vercel Web Analytics</strong>, which is cookieless: it records page views and the custom events
        listed above using a salted hash that rotates daily, so visits cannot be stitched into a profile over time. We
        also keep our own first-party event counts (event name + random device id) to understand activation and
        retention. Neither can identify you or your child. Clearing site data gives you a new random id.
      </p>

      <H id="cookies">5. Cookies and storage</H>
      <p>
        TinyTable sets no cookies. We use <code>localStorage</code> (your data), <code>sessionStorage</code> (a few
        dismissals for the current visit), <code>IndexedDB</code> (reminder schedule for the installed app) and a service
        worker so the app opens offline. Vercel Analytics sets no cookies either.
      </p>

      <H id="sharing">6. Sharing with the people who feed your baby</H>
      <p>
        Share links are read-only public pages that expire after 7 days. Anyone who has the link can see that
        snapshot; treat it like a photo you send to a grandparent. Revoke access by waiting for expiry or asking us to
        remove the token.
      </p>

      <H id="security">7. Security</H>
      <p>
        All traffic is HTTPS. There is no password to steal because there is no account. Backups are end-to-end
        encrypted with your passphrase. Model-provider requests are sent directly from our server over TLS.
      </p>

      <H id="your-rights">8. Your choices and rights</H>
      <ul className="mt-3 list-disc space-y-2.5 pl-5 marker:text-peach">
        <li><strong>Access &amp; portability:</strong> Me → Backup &amp; restore (encrypted file); Journal → pediatrician summary (print/PDF).</li>
        <li><strong>Delete on-device data:</strong> Me → Clear all my data.</li>
        <li>
          <strong>Delete server records:</strong> email{" "}
          <a href="mailto:privacy@tinytable.app" className="font-bold text-peach-deep underline underline-offset-2">privacy@tinytable.app</a>{" "}
          with the device id shown at the bottom of Me (Settings → Privacy) or a share link you created; we delete
          counters, snapshots and entitlements within 30 days.
        </li>
        <li><strong>Opt out of the model:</strong> use the app without talking to Pip in natural language — every feature also works through buttons.</li>
        <li>
          Depending on where you live (for example the EU/EEA under GDPR or California under the CCPA/CPRA), you may
          have additional rights to object to or restrict processing; the email above covers all of them.
        </li>
      </ul>

      <H id="we-never-collect">9. What we never collect</H>
      <p>Precise location, contacts, photos or video, microphone, health records, advertising identifiers, or data brokers of any kind.</p>

      <H id="changes">10. Changes &amp; contact</H>
      <p>
        If we change what leaves your phone, we will say so in the app before the change takes effect. Questions:{" "}
        <a href="mailto:privacy@tinytable.app" className="font-bold text-peach-deep underline underline-offset-2">privacy@tinytable.app</a>.
        Source links (AAP, NHS, FDA, CDC, WHO) open third-party sites with their own policies.
      </p>
    </article>
  );
}
