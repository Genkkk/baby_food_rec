# Deploying TinyTable (Vercel)

> Vercel is the right home for this app: Next.js 16 with zero config, HTTPS (a service worker and `navigator.share` need it), a public URL for read-only share links, preview deployments per branch, and a Washington, D.C. region for US parents.

## What is stateless and what is not

Baby data never touches the server (localStorage on the parent's phone). The server keeps four **tiny** documents, and on Vercel the function filesystem is read-only and ephemeral — so they live in Redis (Upstash via the Vercel Marketplace) when `KV_REST_API_URL`/`KV_REST_API_TOKEN` are set, and in `.data/*.json` locally:

| Store | Key | What breaks without Redis on Vercel |
|---|---|---|
| Free quota | `tinytable:quota` | resets on every cold start (advisory only) |
| Share links | `tinytable:shares` | **share links vanish** — partner gets "ask again" |
| Entitlements | `tinytable:entitlements` | Stripe purchases / restore purchases don't persist |
| Counters | `tinytable:events` (list) | analytics lost |

## Steps

1. **Create the project** (CLI is installed globally; the app lives in `web/`):
   ```bash
   cd web
   vercel login            # browser/device flow, once
   vercel link             # answer: root directory = web, Framework = Next.js
   ```
   The `vercel.json` in `web/` pins the functions to `iad1`, serves `/sw.js` with `no-cache` + `Service-Worker-Allowed: /`, and caches icons immutably.
2. **Add Redis**: Vercel dashboard → project → Storage → Create Database → Upstash for Redis → Connect to the project (environment variables `KV_REST_API_URL` / `KV_REST_API_TOKEN` are injected). Free tier is plenty (four small keys).
3. **Environment variables** (Settings → Environment Variables; see `web/.env.example`): `DEEPSEEK_API_KEY` (+ base URL/model), `TINYTABLE_ADMIN_KEY`, and when going live `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`.
4. **Deploy**:
   ```bash
   cd web && vercel --prod
   ```
   Or connect the GitHub repo (Root Directory `web`) and let every push to `feat/tinytable-overseas-rebuild` → `main` deploy.
5. **Smoke test on the `*.vercel.app` URL** (not localhost): install to the home screen (Chrome → install icon), turn the network off and open Today (offline shell + on-device plan), create a share link and open it in a private window, make a free second generation (quota 429), and run `stripe listen --forward-to <url>/api/stripe/webhook` with a test card.
6. **Admin counters**: `curl "<url>/api/events?key=$TINYTABLE_ADMIN_KEY"` → counts per event and per day. North-star W4 = distinct devices with `meal_logged` on ≥ 4 days in a week (compute from the JSONL export or the per-day counts).

## Gotchas we hit (2026-11-28)

- **Root Directory must be `web`** (Settings → General). The project was first linked by CLI from `web/`, which leaves it empty; the first Git builds ran at the repo root and failed in 3 s. With it set, the build takes ~48 s.
- **Vercel Authentication protected the production URL too** (`ssoProtection = all_except_custom_domains` is the default): every request to `*.vercel.app` returned 401/302 to the login — including the read-only share links a partner must open. Fix: Settings → Deployment Protection → Vercel Authentication → *Only Preview Deployments* (or `PATCH /v9/projects/:id {"ssoProtection":{"deploymentType":"preview"}}`), or attach a custom domain (always public).
- **`git push` from a China network**: a global `url.https://gh-proxy.com/...insteadOf https://github.com/` rewrites *pushes* to the read-only mirror; `GIT_CONFIG_GLOBAL=/dev/null git -c credential.helper=store push` bypasses it. `api.vercel.com` and `*.vercel.app` flap from the dev machine — verify from GitHub instead: `gh workflow run smoke.yml -R Genkkk/baby_food_rec`, then `gh run view <id> --log`.
- Env vars are per environment: `vercel env add NAME ENV` takes exactly one of production / preview / development per call.

## Why not the alternatives

- **A VPS / Fly.io with a volume** would keep the JSON files as-is, but you then own HTTPS, deployments and the domain — not worth it before product-market fit.
- **Cloudflare Pages** works for Next 16 but with more friction (runtime compat, PWA headers); Vercel is the path of least resistance here.

## Before calling it "live"

- Real Stripe keys + a `stripe listen` end-to-end test (the webhook signature check is WebCrypto-only, no SDK).
- A privacy policy page (COPPA/GDPR-aware copy is in the app; the page is not written yet).
- The landing page FAQ JSON-LD and the 119 food guides are the SEO surface — submit the sitemap (Next emits `/sitemap.xml` only if you add `app/sitemap.ts`; add it before launch).
