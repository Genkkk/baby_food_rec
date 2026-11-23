import fs from "node:fs";
// 1. Landing CTA banner: dead bg-green → bg-clay-deep; white text on it is fine
let p = "src/app/page.tsx"; let s = fs.readFileSync(p, "utf8");
s = s.replace(/card-flat flex flex-col items-start justify-between gap-5 bg-green p-8 text-white/, "card-flat flex flex-col items-start justify-between gap-5 bg-clay-deep p-8 text-white");
// landing nav links 32 → 36px
s = s.replace(/className="rounded-lg px-3 py-1\.5 transition-colors hover:bg-bg-subtle hover:text-ink"/g, "className="rounded-lg px-3 py-2 transition-colors hover:bg-bg-subtle hover:text-ink"");
fs.writeFileSync(p, s);
// 2. onboarding logo link min height
p = "src/app/onboarding/page.tsx"; s = fs.readFileSync(p, "utf8");
s = s.replace("<Link href=\"/\"><Logo compact /></Link>", "<Link href=\"/\" className=\"flex min-h-9 items-center\"><Logo compact /></Link>");
fs.writeFileSync(p, s);
// 3. recipe list heart buttons 32 → 36
p = "src/app/(app)/recipes/page.tsx"; s = fs.readFileSync(p, "utf8");
s = s.replace("flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-bg-subtle", "flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-bg-subtle");
fs.writeFileSync(p, s);
console.log("done");