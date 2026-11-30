import type { ReactNode } from "react";
import { CheckedAgainst } from "@/components/safety/checked-against";

/** Section anchors, in order (the page renders them as an "On this page" index). */
export const PRIVACY_SECTIONS: { id: string; title: string }[] = [
  { id: "on-your-phone", title: "What stays on your phone" },
  { id: "what-we-receive", title: "What our server receives, and why" },
  { id: "children", title: "Children's privacy" },
  { id: "analytics", title: "Anonymous usage statistics" },
  { id: "cookies", title: "Cookies and storage" },
  { id: "sharing", title: "Sharing with the people who feed your baby" },
  { id: "security", title: "Security" },
  { id: "your-rights", title: "Your choices and rights" },
  { id: "we-never-collect", title: "What we never collect" },
  { id: "changes", title: "Changes and contact" },
  { id: "credits", title: "Credits and recipe sources" },
];

/**
 * The privacy policy, written for a tired parent rather than a lawyer:
 * what stays on the phone, what leaves it and why, and how to delete it.
 * Keep every claim in step with the code (lib/track.ts, lib/app-state.tsx,
 * lib/share-store.ts, lib/backup.ts): this page is the contract.
 */

function H({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="t-headline mt-10 scroll-mt-24 border-t border-hairline pt-6 text-fg">
      <a href={"#" + id} className="no-underline hover:text-brand-fg">
        {children}
      </a>
    </h2>
  );
}

export function PrivacyPolicy({ updatedAt = "November 29, 2026" }: { updatedAt?: string }) {
  return (
    <article className="t-body max-w-[68ch] text-fg-muted [&_code]:rounded-md [&_code]:bg-sunken [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[14px] [&_code]:text-fg [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-fg">
      <p className="t-footnote text-fg-subtle">Last updated {updatedAt}</p>

      <div className="mt-5 rounded-panel bg-brand-soft p-5 md:p-6 [&_p]:mt-0">
        <p className="t-headline text-brand-fg">The short version</p>
        <p className="t-body mt-2 text-fg">
          TinyTable is free and there is no account. Everything about your baby (profile, plans, meal logs, allergen
          history, pantry, stickers) lives in your phone&apos;s browser storage and nowhere else. Meal plans are made on
          your phone by pediatric safety rules; no AI and no outside service sees your baby&apos;s details. We count
          anonymous app usage (a random device id and events like &ldquo;meal logged&rdquo;) to learn which features
          help, never anything about your baby. We do not advertise and we do not sell data. You can delete everything
          with one tap.
        </p>
      </div>

      <H id="on-your-phone">1. What stays on your phone</H>
      <p>
        TinyTable stores a single document in your browser&apos;s <code>localStorage</code> (keys starting with{" "}
        <code>tinytable.</code>): your baby&apos;s optional first name and birthday, feeding approach, diet style,
        allergen avoid list, the foods they love or refuse, daily plans, meal logs and reactions, the allergen map,
        your pantry list, streak stickers, and reminder and daycare settings. Daily plans are generated right here on
        the device. Siblings
        are kept as separate documents. When you export your data, the file is saved to your own device or cloud
        drive; it is plain, readable JSON, so keep it somewhere private. We never receive it.
      </p>
      <p>
        This data never leaves the device on its own. Clearing the browser&apos;s site data for TinyTable, browsing in
        a private window, some browsers removing storage for sites you haven&apos;t opened in a while, or tapping{" "}
        <strong>Settings → Clear all my data</strong> deletes it permanently. There is no server copy, so the only way
        to get it back is a file you exported (<strong>Settings → Export my data</strong>).
      </p>

      <H id="what-we-receive">2. What our server receives, and why</H>
      <p>Only two things ever reach our server, and neither carries your baby&apos;s details:</p>
      <ul className="mt-3 list-disc space-y-2.5 pl-5 marker:text-brand-fg">
        <li>
          <strong>Share links</strong> (<code>/api/share</code>), only when you create one: a snapshot of one or two days
          of meals, your baby&apos;s first name if you set one, and nothing else: no birthday, no allergies, no logs. It
          is stored for 7 days and anyone with the link can read it. Allergen details are deliberately never included.
        </li>
        <li>
          <strong>Anonymous usage events</strong> (<code>/api/events</code>): an event name (like{" "}
          <code>meal_logged</code>), a few short labels (like the meal slot or the baby&apos;s age in months at setup),
          a timestamp and a random device id. Never a name, birthday, food, note or log. See section 4.
        </li>
      </ul>
      <p>
        There are no payments, no AI or language-model providers, and no ad networks. These small server records
        (usage events and share snapshots) live in a Redis store in Vercel&apos;s US region; shares expire after 7 days.
      </p>

      <H id="children">3. Children&apos;s privacy</H>
      <p>
        TinyTable is operated by a parent or legal guardian, who confirms this at onboarding before any profile is
        created. We ask only for an optional first name and a birthday; there are no accounts, no photos, no location,
        no contacts, no health records. The service provides educational information, not medical advice, and every
        safety message cites its source.
      </p>
      <CheckedAgainst sources={["AAP", "CDC"]} />

      <H id="analytics">4. Anonymous usage statistics</H>
      <p>
        TinyTable is free, and we want to know whether it is actually useful. So we count how the app is used, not who
        uses it:
      </p>
      <ul className="mt-3 list-disc space-y-2.5 pl-5 marker:text-brand-fg">
        <li>
          <strong>A random device id</strong>, created on your phone the first time you open TinyTable. It is not tied to
          a name, email, phone number or advertising id. Clearing site data gives you a new one.
        </li>
        <li>
          <strong>Events</strong> such as app opened, setup finished, plan made, meal logged, recipe viewed or cook mode
          used, with short labels (like the meal slot) and a time. We use them to see how many people use TinyTable,
          whether they come back, and which features matter.
        </li>
        <li>
          <strong>Vercel Web Analytics</strong>, which is cookieless: it records page views using a salted hash that
          rotates daily, so visits cannot be stitched into a profile over time.
        </li>
      </ul>
      <p>None of this includes your baby&apos;s name, birthday, foods, allergies, notes or logs, and none of it is sold or shared.</p>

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
        All traffic is HTTPS. There is no password to steal because there is no account. Exported files are not
        encrypted, so store them like any other private document.
      </p>

      <H id="your-rights">8. Your choices and rights</H>
      <ul className="mt-3 list-disc space-y-2.5 pl-5 marker:text-brand-fg">
        <li><strong>Access &amp; portability:</strong> Settings → Export my data / Import from a file (one JSON file, works on any device); Journal → pediatrician summary (print/PDF).</li>
        <li><strong>Delete on-device data:</strong> Settings → Clear all my data.</li>
        <li>
          <strong>Delete server records:</strong> email{" "}
          <a href="mailto:privacy@tinytable.app" className="font-semibold text-brand-fg underline underline-offset-2">privacy@tinytable.app</a>{" "}
          with the device id shown at the bottom of Settings (Privacy) or a share link you created; we delete
          usage events and share snapshots within 30 days.
        </li>
        <li>
          Depending on where you live (for example the EU/EEA under GDPR or California under the CCPA/CPRA), you may
          have additional rights to object to or restrict processing; the email above covers all of them.
        </li>
      </ul>

      <H id="we-never-collect">9. What we never collect</H>
      <p>Precise location, contacts, photos or video, microphone, health records, advertising identifiers, or data brokers of any kind.</p>

      <H id="changes">10. Changes and contact</H>
      <p>
        If we change what leaves your phone, we will say so in the app before the change takes effect. Questions:{" "}
        <a href="mailto:privacy@tinytable.app" className="font-semibold text-brand-fg underline underline-offset-2">privacy@tinytable.app</a>.
        Source links (AAP, NHS, FDA, CDC, WHO) open third-party sites with their own policies.
      </p>

      <H id="credits">11. Credits and recipe sources</H>
      <p>
        <strong>Food illustrations:</strong> Fluent Emoji by Microsoft, MIT License.{" "}
        <a href="https://github.com/microsoft/fluentui-emoji" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-fg underline underline-offset-2">
          github.com/microsoft/fluentui-emoji
        </a>
      </p>
      <p>
        <strong>Recipes</strong> are adapted from trusted public-health and university sources, including NHS Best Start
        in Life, First Steps Nutrition Trust, US university extension programs, the American Academy of Pediatrics
        (HealthyChildren.org) and eatright.org (Academy of Nutrition and Dietetics). Each recipe page names and links
        its source. TinyTable is not affiliated with or endorsed by these organizations.
      </p>
    </article>
  );
}
