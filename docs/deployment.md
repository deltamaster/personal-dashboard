# Deployment Runbook

Alibaba Cloud provisioning and deploy steps. Constants and env vars: [AGENTS.md](../AGENTS.md). OTS table schemas: [TECHNICAL_SPEC.md](../TECHNICAL_SPEC.md). Terraform detail: [terraform/README.md](../terraform/README.md).

**Preferred:** Terraform via GitHub Actions **Terraform** workflow — OTS, OSS, FC, CDN. RAM user + role are **not** created by Terraform (existing credentials + AssumeRole).

| Stack | Region | Domain | Terraform | Deploy on `main` push |
|---|---|---|---|---|
| Shanghai (prod) | `cn-shanghai` | `pd.huhansen.cn` | yes | yes |
| QA | `ap-southeast-1` | `pd-qa.huhansen.com` | auto on non-`main` push | other branches only |

The public site prod origin is `www.huhansen.cn` (Shanghai). QA mirrors it at `www-qa.huhansen.com` (Singapore, Cloudflare-proxied).

---

## 1. Provision (one-time)

Run **Actions → Terraform → apply** for the target stack. Shanghai requires ICP on `huhansen.cn` before CDN. Dashboard `pd.huhansen.cn` stays `cdn_scope = domestic`; public site `www.huhansen.cn` uses `www_cdn_scope = global`.

After first apply:

1. Add DNS records (Alibaba DNS for `.cn`, Cloudflare for QA `.com` — see [terraform/README.md § CDN + DNS](../terraform/README.md))
2. Add Azure redirect URI for the stack subdomain
3. Run **Deploy API** then **Deploy Web** for that stack

**Retired SG prod (`pd.huhansen.com`):** removed Jul 2026. One-off teardown script: `scripts/destroy-sg-prod.sh` (requires AssumeRole). Remove Azure redirect URI and Cloudflare DNS for `pd.huhansen.com` manually.

---

## 2. Deploy

**Push to `main`:** **Deploy Web** and **Deploy API** run for Shanghai prod (skipped when the push is only Markdown / `docs/**`). Non-`main` branches deploy QA only. Manual runs: pick a single stack in `workflow_dispatch`.

| Artifact | Build | Destination |
|---|---|---|
| Static UI | `npm run build` → `out/` | OSS web bucket (`huhansen-web` / `pd-web-qa`) |
| Public site | `public-site/` (static HTML) | OSS `huhansen-www` → `www.huhansen.cn` (QA: `huhansen-www-qa` → `www-qa.huhansen.com`) |
| Dashboard API | `npm run build:api` + `package:api` → `api.zip` | OSS vault → FC custom runtime |
| Public songs API | `functions/www-songs/` | OSS vault `fc/www-songs.zip` → FC `www-songs` (QA: `www-songs-qa`) |

FC runtime env for the dashboard API (set by Terraform and refreshed on Deploy API) includes Auth.js vars, OTS, vault + web bucket names, and `OSS_MEDIA_BUCKET` equal to the web bucket. `AUTH_URL` must be the stack CDN origin.

**Public site (`www.huhansen.cn` / QA `www-qa.huhansen.com`):** provision via Terraform (`create_www_site = true` on both stacks). Deploy pages with **Actions → Deploy Public Site** or a push under `public-site/` (`main` → prod, other branches → QA). Song list page: `public-site/songs/` (`/songs/`). Browser-only toolbox: `public-site/tools/` (`/tools/`). Level 0 architecture game demo: `public-site/game/` (`/game/`). Data: OTS `www_songs` on that stack's dashboard instance. Public read: FC `www-songs` / `www-songs-qa` at `GET /api/songs` (pay-per-invocation, no provisioned instances). Dashboard edits: `/songs/` with `requireSession` on songs API handlers. Deploy the songs function with **Actions → Deploy www songs API** after Terraform creates it. Optional import: `node scripts/www-songs.mjs --prod import --from mysonglist`. DNS: Alibaba CNAME `www` → Terraform output `www_cdn_cname`; Cloudflare proxied CNAME `www-qa` → QA `www_cdn_cname`. Hero layout: [public-site/LAYOUT.md](../public-site/LAYOUT.md).

---

## 3. Verify

| Check | Expected |
|---|---|
| `https://pd.huhansen.cn/` | Static shell loads |
| `/auth/signin/` | Microsoft button |
| Sign in as allowlisted email | Dashboard + session cookie |
| Sign in as other account | `/auth/error/` |
| `GET /api/portfolio/holdings/` without cookie | 401 |
| Same with session | 200 JSON |
| Vault object URL without credentials | 403 |
| Web bucket JS/CSS, `/travel/images/…`, `/movies/posters/…` | 200 via CDN |
| `https://www.huhansen.cn/songs/` | Public song list |
| `https://www.huhansen.cn/tools/` | Public browser-only toolbox |
| `https://www.huhansen.cn/game/` | Level 0 architecture game demo |
| `GET https://www.huhansen.cn/api/songs` | 200 JSON, no cookie |
| `https://www-qa.huhansen.com/` | QA public site homepage |
| `https://www-qa.huhansen.com/songs/` | QA public song list |
| `https://www-qa.huhansen.com/tools/` | QA browser-only toolbox |
| `https://www-qa.huhansen.com/game/` | QA Level 0 architecture game demo |
| `GET https://www-qa.huhansen.com/api/songs` | 200 JSON, no cookie |

---

## 4. Cost (single user, light use)

Principles (avoid hourly/reserved billing): [AGENTS.md § Cost control](../AGENTS.md#cost-control-principles).

≈ **¥10–30/month** per stack when following those rules — mostly OSS storage + CDN egress. FC ≈ ¥0 at this traffic. **No** FC provisioned instances, **no** OTS search indexes or reserved CU.

Watch for bill lines that charge while idle: OTS `#search_index` **预留读能力**, FC **预留实例**, NAT/SLB hourly fees.

---

## 5. Migration

One-off import scripts: [TECHNICAL_SPEC.md § Migration](../TECHNICAL_SPEC.md#migration).
