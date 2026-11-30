# v6 simplification plan (UX audit of the warm build, 2026-11-29)

Accepted by lead. Owner direction: cozier, simpler, easier to understand. Source: principal-UX audit of 59 screenshots (phone + desktop).
Some audit items refer to things already removed in v6 (Pip pills, pricing): owners verify against the current build and skip those.

## Decisions (binding)
* **Tabs 5 → 4: Today · Week · Foods · Journal.** "Progress" is renamed "Journal". **Me leaves the tab bar**: it opens from the header (baby avatar/name chip + gear) on phone and from the sidebar footer on desktop. Routes are unchanged.
* **Pantry merges into Foods**: the "Cook from what you have" block on /explore is the pantry; the standalone /pantry page redirects to /explore#pantry (or keeps working as a deep page reached only from that block, owner's choice), no "Pantry" header button.
* **Onboarding = 3 screens**: (1) name optional + birthday, (2) allergies (default none, "Not sure? Skip"), (3) consent as the CTA "Set the table". Approach, diet, dislikes, units default and live in settings.
* **Zeros never shown as deficits** ("0 of 9", "0 of 7", "0 meals logged"): hide or say what's next ("Peanut is next").
* **Danger red only for true hazards.** "Not today" (a normal log) is neutral; "Not yet" is muted/info; "safe/cleared/done" uses the sage `ok` tokens.
* **Human units**: ages "8 months old" (no day counts after 3 months), no stage jargon in chrome, no time windows next to durations.
* **Max one safety callout per meal card on Today**, max one tip line, max one health-moment card (1 line + 1 action).
* **Source acronyms** (AAP/CDC/FDA/LEAP/NHS chips) collapse to one plain source line per page with links ("Checked against AAP and FDA guidance").
* **Exit survey** no longer auto-opens after 7 days away; only offered from "Clear my data"/About.
* Sick/travel modes, time budget, texture ladder: demoted (Week "A different week?" row; settings; recipe/cook content).
* Week: Staples card removed; shopping rows show a count chip ("used 6×") instead of day strings.
* Foods cards: no per-card "Safe for your baby" pill (it lives on recipe detail).
* Recipe pages show their **source** ("From NHS Best Start in Life", linked) prominently.
