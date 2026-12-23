# AGENTS.md — Personal Dashboard

> **Read this first.** Single source of truth for AI agents and implementers.
> Repo status: **portfolio, travel, movies, and songs modules are implemented**. Shanghai prod + Singapore QA stacks in Terraform; apply/deploy via GitHub Actions.

## Doc map

| Read when… | Document |
|---|---|
| Starting any task | This file (`AGENTS.md`) |
| Implementing auth, data models, APIs, UI | [TECHNICAL_SPEC.md](./TECHNICAL_SPEC.md) |
| Provisioning, deploy, or **cost / billing** decisions | [AGENTS.md § Cost control](./AGENTS.md#cost-control-principles) · [docs/deployment.md](./docs/deployment.md) |
| Human-oriented product overview | [README.md](./README.md) |
| Public site hero layout | [public-site/LAYOUT.md](./public-site/LAYOUT.md) |
| Public time-tool holiday sources and update dates | [docs/public-site-holidays.md](./docs/public-site-holidays.md) |
| Terraform stacks, CDN/DNS, OTS tables | [terraform/README.md](./terraform/README.md) |

Do not duplicate content across these files. If something conflicts, **AGENTS.md wins**.

---

## Product scope

Personal dashboard for one user (`huhansen318@hotmail.com`):

| Module | Data |
|---|---|
| **Portfolio** | Holdings, NAV, PnL, risk (R1–R5), staleness alerts, redemption |
| **Travel** | Visits, flights, trains, CDN-served photo gallery |
| **Movies** | Douban-linked watch log, ratings, director stats |
| **Songs** | Public playlist (`www.huhansen.cn/songs`, QA `www-qa.huhansen.com/songs`), edited on the dashboard |
| **Public tools** | Browser-only utilities at `www.huhansen.cn/tools` (X.509 parser, image crop/compress) |

The public personal site (`www.huhansen.cn`) is a separate static origin in `public-site/`. QA mirrors it at `www-qa.huhansen.com`. Modules use live OTS data in production. One-off SQLite import scripts remain under `scripts/` (see [TECHNICAL_SPEC.md § Migration](./TECHNICAL_SPEC.md#migration)).

---

## Hard constraints

| Rule | Value |
|---|---|
| Users | Exactly one — `huhansen318@hotmail.com` |
| Microsoft accounts | **Personal (consumer) only** — no work/school |
| Cloud | **Alibaba Cloud only** — no Vercel, no AWS |
| Compute billing | **No hourly/always-on cost** — FC pay-per-invocation; static UI on OSS |
| Domain | `huhansen.cn` (registered with Alibaba) |
| Region | Shanghai prod `cn-shanghai` (`pd.huhansen.cn`, ICP); QA `ap-southeast-1` (`pd-qa.huhansen.com`, public site `www-qa.huhansen.com`) |
| OSS web bucket | **Public read** — static HTML/JS/CSS, visit photos (`travel/images/`), movie posters (`movies/posters/`) |
| OSS vault bucket | **Private** — FC zip artifacts only; block public access |
| Auth protocol | OAuth 2.0 Authorization Code — **not** Implicit Flow |
| Static UI | Next.js `output: "export"` — no SSR in production |
| API auth | Session check in **every** dashboard API handler (client guard is UX only). Auth.js routes and the public `www-songs` `GET /api/songs` are the exceptions. |

---

## Cost control principles

**Default:** bill on **usage** (requests, bytes, CU consumed), not on **existence** (hours a resource is provisioned, reserved capacity, idle instances). This is a single-user dashboard with low traffic — fixed hourly costs dominate quickly.

### Avoid — existence / reserved billing

| Pattern | Example | Why it hurts here |
|---|---|---|
| Always-on compute | ECS, ECI, ACK nodes, FC **`minInstances` > 0** | Charges 24×7 even with zero requests. **Rule:** `FC_MIN_INSTANCES=0`; leave FC provision unset (default 0). Do not manage `alicloud_fcv3_provision_config` with `target = 0` — Aliyun does not persist that config, and Terraform create then fails on read. |
| Reserved throughput | OTS **预留读/写 CU** on tables; Tablestore **多元索引** (`#search_index` 预留读) | Hourly per CU / per index, **independent of queries**. Six unused search indexes across three OTS instances cost ~**¥120+/month** in 2026 while actual 按量读/写 stayed in the free tier. **Rule:** no search indexes; no manual reserved CU unless measured need. |
| Duplicate prod stacks | Running **QA + CN prod** all month with the same reserved extras | Multiplies fixed lines (indexes, reserved CU) by stack count. **Rule:** tear down or avoid reserved features on QA; don’t leave QA infra provisioned when not testing. |
| Always-on networking | NAT Gateway, SLB/ALB with hourly fee, VPN | Hourly + traffic. **Rule:** CDN → OSS / FC HTTP trigger only; no NAT/SLB in architecture. |
| Managed DB always on | ApsaraDB RDS, Redis **按量但实例常驻** tiers | Hourly instance fee. **Rule:** OTS pay-per-CU + OSS; no RDS. |
| Over-provisioned storage class | OSS IA/Archive for hot static assets; huge vault without lifecycle | Low traffic but wrong tier still adds cost. **Rule:** standard OSS for web + vault; lifecycle only when vault grows. |

### Prefer — usage-aligned billing

| Pattern | This project |
|---|---|
| Serverless API | FC **pay-per-invocation** (`custom.debian10` zip for the dashboard API; `nodejs20` for `www-songs`; `minInstances: 0`) |
| Static UI | Next.js **`output: "export"`** → OSS; no SSR/container always running |
| Data reads/writes | OTS **`GetRange`** on small tables; 按量 CU within monthly free tier (10M read / 10M write CU) |
| Media | Visit photos and posters on the public web bucket, served through CDN; vault holds private FC zips |
| Edge | CDN — cost follows traffic, not idle servers |

### Acceptable existence billing (small at this scale)

Some lines are **GB·hour** or **hourly minimums** but stay negligible for one user:

- **OTS / OSS storage** — scales with data size; currently within or near free tiers.
- **CDN domain** — no heavy traffic; cost is mostly egress when used.
- **OTS instance** itself (CU mode) — no instance hourly fee; danger is **reserved/index** add-ons, not the instance existing.

### Before adding or changing cloud resources

1. **Does it bill per hour / per reserved unit while idle?** If yes, reject or gate behind explicit approval.
2. **Is there a serverless / pay-per-use alternative?** (FC vs ECS, OSS static vs SSR host, GetRange vs search index.)
3. **Will this multiply across CN prod + QA?** Estimate **×2** for reserved-style costs.
4. **Check the bill item name** in 费用与成本 → 账单详情 (`预留读能力`, `#search_index`, `预留实例`, NAT, SLB, etc.).

Infrastructure examples and OTS index policy: [terraform/README.md § OTS](./terraform/README.md#ots-no-search-indexes). Rough monthly envelope: [docs/deployment.md § Cost](./docs/deployment.md#4-cost-single-user-light-use).

---

## Constants

```
# Shanghai (mainland prod, ICP on huhansen.cn)
AUTH_URL_PROD= https://pd.huhansen.cn
OTS_INSTANCE= pd-dashboard
OTS_ENDPOINT= https://pd-dashboard.cn-shanghai.ots.aliyuncs.com
OSS_WEB_BUCKET= huhansen-web
OSS_VAULT_BUCKET= personal-dashboard-vault
OSS_WWW_BUCKET= huhansen-www
WWW_DOMAIN= www.huhansen.cn

# QA (Singapore region, overseas) — dashboard clone + public site mirror
AUTH_URL_QA= https://pd-qa.huhansen.com
OTS_INSTANCE_QA= pd-dash-qa
OTS_ENDPOINT_QA= https://pd-dash-qa.ap-southeast-1.ots.aliyuncs.com
OSS_WEB_BUCKET_QA= pd-web-qa
OSS_VAULT_BUCKET_QA= pd-vault-qa
OSS_WWW_BUCKET_QA= huhansen-www-qa
WWW_DOMAIN_QA= www-qa.huhansen.com

DOMAIN= huhansen.cn
ALLOWED_USER_EMAIL= huhansen318@hotmail.com
MICROSOFT_WELL_KNOWN= https://login.microsoftonline.com/consumers/v2.0/.well-known/openid-configuration
MICROSOFT_CONSUMER_TENANT_ID= 9188040d-6ce5-4aae-b5-5e4b370a0ae8  # documented Microsoft consumer tenant

FC_SERVICE= personal-dashboard
FC_FUNCTION= api          # QA: api-qa
FC_FUNCTION_WWW_SONGS= www-songs  # QA: www-songs-qa
FC_MIN_INSTANCES= 0       # required — zero idle cost
```

The live OIDC provider in `lib/auth/microsoft-consumer-provider.ts` uses the consumers well-known URL and sets issuer `https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0`. Implementation details: [TECHNICAL_SPEC.md § Authentication](./TECHNICAL_SPEC.md#authentication).

---

## Architecture

```
https://pd.huhansen.cn                    https://www.huhansen.cn
        │                                          │
   Alibaba CDN (+ SSL)                        Alibaba CDN (+ SSL)
        │                                          │
        ├── /*      → OSS huhansen-web             ├── /*         → OSS huhansen-www
        │           (static export + photos        └── /api/songs → FC www-songs
        │            + posters, public)                       (GetRange www_songs)
        └── /api/*  → FC api (custom.debian10 zip)
                            │
                            ├── OTS pd-dashboard (8 tables)
                            └── OSS personal-dashboard-vault (private FC zips)
```

Shanghai prod CDN scopes differ: `pd.huhansen.cn` is `domestic` (仅中国内地); `www.huhansen.cn` is `global`. QA uses the same CDN → OSS / FC pattern at `pd-qa.huhansen.com` with `pd-web-qa`, `pd-vault-qa`, `pd-dash-qa`, and FC `api-qa`. The public site QA mirror is `www-qa.huhansen.com` → OSS `huhansen-www-qa`, with `/api/songs` → FC `www-songs-qa` reading `pd-dash-qa` table `www_songs`. Cloudflare proxies `pd-qa` and `www-qa`; Aliyun CDN SSL stays off on those QA hostnames. QA CDN scope is `overseas`.

**Two deploy artifacts** (cannot be one Next.js build):

| Artifact | Build | Destination |
|---|---|---|
| Static UI | `npm run build` → `out/` | `oss://huhansen-web/` (QA: `pd-web-qa`) |
| API server | `npm run build:api` + `npm run package:api` → `api.zip` | OSS vault → FC custom runtime |

Auth routes live on FC at `/api/auth/*`. CDN keeps a single browser origin so session cookies work.

---

## Environment variables

Full list — defined once here; [docs/deployment.md](./docs/deployment.md) shows which go on FC.

```env
# Auth.js
AUTH_URL=http://localhost:3000          # prod: https://pd.huhansen.cn
AUTH_SECRET=

# Microsoft (personal accounts only; no AZURE_AD_TENANT_ID)
AUTH_MICROSOFT_ENTRA_ID_ID=
AUTH_MICROSOFT_ENTRA_ID_SECRET=
ALLOWED_USER_EMAIL=huhansen318@hotmail.com

# Optional local/agent bypass (hosted prod and QA leave these unset)
MICROSOFT_AUTH_ENABLED=
NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED=

# Alibaba RAM user (AssumeRole only) + role for OTS/OSS (local + FC runtime)
ALIBABA_CLOUD_ACCESS_KEY_ID=
ALIBABA_CLOUD_ACCESS_KEY_SECRET=
ALIBABA_CLOUD_ROLE_ARN=
# Local dev session name; FC uses personal-dashboard-fc (set in Terraform / Deploy API)
ALIBABA_CLOUD_ROLE_SESSION_NAME=personal-dashboard
ALIBABA_CLOUD_REGION=cn-shanghai

# OTS
OTS_ENDPOINT=https://pd-dashboard.cn-shanghai.ots.aliyuncs.com
OTS_INSTANCE_NAME=pd-dashboard

# OSS
OSS_WEB_BUCKET=huhansen-web
OSS_WEB_REGION=oss-cn-shanghai
OSS_VAULT_BUCKET=personal-dashboard-vault
OSS_VAULT_REGION=oss-cn-shanghai
OSS_VAULT_ENDPOINT=oss-cn-shanghai.aliyuncs.com
# Visit photos: FC env sets this to the web bucket (prod huhansen-web, QA pd-web-qa)
OSS_MEDIA_BUCKET=
# Optional override for stored/served photo URLs; unset falls back to AUTH_URL on write
MEDIA_PUBLIC_BASE_URL=

# Dummy data (see Cursor Cloud notes)
QA_DUMMY_DATA=
PORTFOLIO_DUMMY_DATA=
TRAVEL_DUMMY_DATA=
MOVIES_DUMMY_DATA=
SONGS_DUMMY_DATA=
```

---

## Repo layout

```
app/
  api/           → FC only (Auth.js + REST)
  auth/          → static export (signin, error)
  portfolio/ travel/ movies/ songs/
components/
  auth-guard.tsx → client-side route protection
lib/
  auth.ts api-auth.ts ots/ oss.ts
functions/www-songs/  → public GET /api/songs
public-site/          → www.huhansen.cn
docs/
TECHNICAL_SPEC.md
AGENTS.md
```

---

## Implementation status

1. Azure app registration (personal accounts; redirects on `pd.huhansen.cn`, `pd-qa.huhansen.com`, and localhost) — done
2. Alibaba provisioning — see [docs/deployment.md](./docs/deployment.md)
3. Next.js static export + separate API zip + Auth.js + `AuthGuard` — done
4. Features: portfolio, travel, movies, songs — done
5. CI/CD: static → OSS, API zip → FC, public site + `www-songs` — done
6. SQLite import scripts exist under `scripts/` for one-off use (see spec)

---

## Agent checklist (before marking work done)

- [ ] Single-user allowlist enforced in `signIn` callback, not just client UI
- [ ] Every dashboard `app/api/**` handler (except Auth.js) calls `requireSession()` and returns 401 if missing
- [ ] Vault bucket never publicly readable; it stores FC zips
- [ ] Web bucket holds static assets plus CDN-served visit photos and movie posters
- [ ] `AUTH_URL` in prod is `https://pd.huhansen.cn` (QA: `https://pd-qa.huhansen.com`), not the FC trigger URL
- [ ] FC `minInstances` = 0 for `api` / `api-qa` and `www-songs` / `www-songs-qa`
- [ ] New infra follows [§ Cost control](./AGENTS.md#cost-control-principles) — no existence/reserved billing without explicit need
- [ ] Portfolio `updated_at` only changes on valuation edits (see spec § Computed fields)
- [ ] OTS has **no search indexes** — app uses `GetRange` + client-side filter; indexes incur `#search_index` 预留读能力 with no benefit (see [TECHNICAL_SPEC.md § Query strategy](./TECHNICAL_SPEC.md#query-strategy--no-search-indexes))

---

## Cursor Cloud specific instructions

Dev environment is plain Next.js 14 (App Router). **Node 24** Active LTS (see `.nvmrc`; CI uses `node-version-file`). FC bundles the matching Node **linux-x64** binary in `api.zip` (`./node/bin/node`); Deploy API syncs `customRuntimeConfig` on every deploy. Standard commands live in `package.json` `scripts` and `docs/SETUP.md`; key notes below.

**Local env file (gitignored):** copy `.env.example` → `.env.local`. At minimum set `AUTH_SECRET` (`openssl rand -base64 32`).

**Critical gotcha — API routes need OAuth vars to even load:** `auth.ts` calls `getOAuthCredentials()` at module load and *throws* if `AUTH_MICROSOFT_ENTRA_ID_ID` / `AUTH_MICROSOFT_ENTRA_ID_SECRET` are missing (outside production build and when Microsoft auth is enabled). Because every `app/api/**` route imports `@/auth`, a missing pair makes **all** API routes (including `/api/auth/session`) return HTTP 500, not 401. For any local API work set both vars — placeholder strings are enough to load the modules and exercise the 401 auth-gate; real Azure values are only needed for an actual Microsoft login.

**Running without cloud backends:** set `QA_DUMMY_DATA=1` to serve built-in sample data for **all** modules (movies/portfolio/travel/songs) without Alibaba OTS, or use the per-module flags `PORTFOLIO_DUMMY_DATA=1` / `TRAVEL_DUMMY_DATA=1` / `MOVIES_DUMMY_DATA=1` / `SONGS_DUMMY_DATA=1` (these per-module flags are dev-only; `QA_DUMMY_DATA` works in any env). All routes still require a valid session unless auth is bypassed (below).

**QA / agent environment (bypass auth):** set `MICROSOFT_AUTH_ENABLED=false` **and** `NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED=false` (both — the `NEXT_PUBLIC_` one is baked into the client bundle at build time). Then auth is bypassed: `requireSession()` returns a stub owner session (API routes skip the 401), `auth.ts` no longer throws on missing OAuth creds, and the client `SessionProvider` reports an authenticated "QA User". Combine with `QA_DUMMY_DATA=1` for a fully offline QA env.

**QA cloud stack (Terraform):** QA is a **second hosted stack** on the main root via `terraform/env/qa.tfvars` (state key `terraform-state-qa-hosted`) — a hosted dashboard clone (`pd-dash-qa`, `pd-web-qa`, `pd-vault-qa`, FC `api-qa`, CDN `pd-qa.huhansen.com`) plus the public site mirror (`huhansen-www-qa`, CDN `www-qa.huhansen.com`, FC `www-songs-qa`) with **Microsoft auth enforced** (no bypass). **Push to non-`main` branches** that touch `terraform/**` auto-applies QA (same routing as Deploy API/Web); override via **Actions → Terraform → stack `qa`**. The apply adopts previously-created QA resources via `terraform/scripts/import-existing.sh`. Photos upload server-side to `pd-web-qa` (FC env `OSS_MEDIA_BUCKET`). See `terraform/README.md`. The live `pd-dashboard` instance is **production** — never seed/pollute it. QA hostnames on `huhansen.com` are resolved in **Cloudflare**, not Alibaba DNS.

**Local QA against the cloud:** to run the app locally pointed at the QA data with auth bypassed, set in `.env.local`: `MICROSOFT_AUTH_ENABLED=false`, `NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED=false`, `OTS_INSTANCE_NAME=pd-dash-qa`, `OTS_ENDPOINT=https://pd-dash-qa.ap-southeast-1.ots.aliyuncs.com`. `scripts/qa-seed.mjs` seeds dummy rows into a QA instance (refuses prod instance names).

**Photo URLs (`MEDIA_PUBLIC_BASE_URL`):** visit photos are uploaded by the API to `OSS_MEDIA_BUCKET` (the public web bucket) and rendered from `oss_url`. New uploads store `<base>/<objectKey>` where `<base>` is `MEDIA_PUBLIC_BASE_URL` or `AUTH_URL`. When `MEDIA_PUBLIC_BASE_URL` is set, `lib/oss.ts toPublicMediaUrl()` rewrites `oss_url` on read. Hosted FC currently leaves `MEDIA_PUBLIC_BASE_URL` unset, so reads return the stored URL. Object keys use `travel/images/`.

**Region stacks:** Shanghai prod (`cn-shanghai`, `pd.huhansen.cn`) is the sole production stack. QA runs on Singapore region only (`ap-southeast-1`, `pd-qa.huhansen.com`). For local dev against live prod data: `OTS_INSTANCE_NAME=pd-dashboard`, `OTS_ENDPOINT=https://pd-dashboard.cn-shanghai.ots.aliyuncs.com`, vault `personal-dashboard-vault`, web `huhansen-web`. **Writes need the RAM user to have `ots:PutRow`/`UpdateRow`/`DeleteRow`** — a read-only key returns `OTSNoPermissionAccess` (ImplicitDeny) on create/edit.

**What true end-to-end needs (external secrets):** a real Microsoft Entra *consumer* OAuth app (`AUTH_MICROSOFT_ENTRA_ID_ID/SECRET`) plus the allowlisted account (`huhansen318@hotmail.com`) to sign in, and Alibaba OTS creds (`ALIBABA_CLOUD_ACCESS_KEY_ID/SECRET`, `OTS_ENDPOINT`, `OTS_INSTANCE_NAME`) for module reads/writes. Without these you can still run/lint/build everything and exercise the authenticated UI against dummy data.

**Commands:** `npm run dev` (port 3000, via `scripts/dev.mjs`), `npm run lint`, `npm run typecheck`, `npm run build` (static export — temporarily stashes `app/api` into `.api-stash/`), `npm run build:api` (standalone — temporarily stashes UI pages into `.ui-stash/` and writes a throwaway `pages/`), `npm run package:api` (FC zip). If a build is interrupted, restore stashed dirs before retrying. `npm run lint` emits non-blocking `react-hooks/exhaustive-deps` warnings in `app/movies/page.tsx`.

**Node version gotcha:** the VM's *default* `node` may be v22, but this repo requires Node **24** (`.nvmrc`, `engines`). Run `nvm use 24` (or `nvm alias default 24`) before any `npm` command — otherwise installs/builds run under the wrong Node.

**Overlayfs `EXDEV` gotcha on `npm run build`:** on a fresh checkout the tracked `app/api` dir sits on the overlay *lower* layer, so `scripts/build-static.mjs`'s `fs.renameSync(app/api → .api-stash)` fails with `EXDEV: cross-device link not permitted`. Force `app/api` onto the upper layer once before building: `cp -a app/api /tmp/api && rm -rf app/api && cp -a /tmp/api app/api && rm -rf /tmp/api` (no tracked-file changes). `npm run build:api` uses copy+delete instead of rename, so it is unaffected. `npm run dev` does not stash/rename and is also unaffected.
