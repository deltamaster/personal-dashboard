# Technical Specification

Implementation reference. **Constraints, constants, and env vars live in [AGENTS.md](./AGENTS.md)** — do not duplicate them here.

---

## Authentication

Auth.js v5 with a custom Microsoft consumer OIDC provider (`lib/auth/microsoft-consumer-provider.ts`). Authorization Code flow with client secret on FC.

### Azure app registration

1. [App registrations](https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade) → New registration
2. Account type: **Personal Microsoft accounts only**
3. Redirect URIs — see [docs/SETUP.md](./docs/SETUP.md)
4. Create client secret under Certificates & secrets
5. Enable ID tokens under Authentication
6. Scopes: `openid`, `profile`, `email`

### `auth.ts`

`auth.ts` builds NextAuth with:

- `MicrosoftConsumerProvider` (`id: "microsoft-entra-id"`), well-known `https://login.microsoftonline.com/consumers/v2.0/.well-known/openid-configuration`, issuer `https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0`
- `signIn` allowlist: email from `user.email`, `profile.email`, `preferred_username`, `mail`, or `upn`, compared lowercase to `ALLOWED_USER_EMAIL` (default `huhansen318@hotmail.com`)
- JWT + session callbacks that copy email and name
- Pages `/auth/signin/` and `/auth/error/`
- HTTPS `AUTH_URL`: PKCE/state/CSRF cookies use `SameSite=None; Secure` for embedded browsers
- Missing OAuth client id/secret throws at import unless this is a production build or Microsoft auth is disabled

`app/api/auth/[...nextauth]/route.ts` exports Auth.js `GET`/`POST` handlers. Those routes are the session issuer; they do not call `requireSession()`.

### Route protection

Production UI is static (no server middleware for auth). `middleware.ts` only sets `Cache-Control: no-store` on `/api/*`.

Two layers:

1. **`AuthGuard`** (`components/auth-guard-inner.tsx`) — uses `SessionProvider` / `fetch("/api/auth/session/")`. Unauthenticated users on non-`/auth` paths are redirected to `/auth/signin/`. Children still render during the check; the API remains authoritative.
2. **`requireSession()` in every dashboard API handler** — returns 401 (authoritative). When `MICROSOFT_AUTH_ENABLED` is disabled, it returns a stub owner session.

Public dashboard pages: `/auth/signin/`, `/auth/error/`. Sign-in POSTs to `/api/auth/signin/microsoft-entra-id/` after fetching CSRF. Error page copy is in `app/auth/error/page.tsx` (access denied, OAuth callback, and configuration cases).

The public site `GET /api/songs` on `www.huhansen.cn` is served by FC `www-songs` with no session.

### API handler pattern

```typescript
import { requireSession } from "@/lib/api-auth";

export async function GET() {
  const { error } = await requireSession();
  if (error) return error;
  // ...
}
```

If OTS is not configured, most data routes return **503**. Movies and songs list return an empty payload in development.

Dummy-data flags are documented in [AGENTS.md](./AGENTS.md).

---

## Database (Tablestore / OTS)

Wide-column NoSQL. PK set at table creation; other columns schemaless. Terraform provisions **8 tables** on every dashboard stack (`terraform/locals.tf`), including `www_songs`.

### Query strategy — no search indexes

List reads use **`GetRange`** (`lib/ots/*.ts`, page size 100). Single-row lookups for updates use **`GetRow`**. Filtering and search run **client-side** (`lib/movies-filter.ts`, `lib/travel-search.ts`, songs manager search). We do **not** provision Tablestore **多元索引** (search indexes).

**Why:** On 高性能型 instances, each search index triggers automatic **预留读能力** on the instance `#search_index` billing line — **existence billing** with no usage benefit while the app never calls SearchIndex APIs (see [AGENTS.md § Cost control](./AGENTS.md#cost-control-principles)). Reintroduce indexes only when server-side filtered queries justify the reserved cost.

**Removing indexes in cloud:** Terraform no longer manages search indexes. **Push this change to a non-`main` branch** to auto-apply QA. **Merge to `main`** to auto-apply Shanghai prod. Data tables stay in place. Alternatively delete remaining indexes in the OTS console (数据表 → 索引管理 → 删除). See [terraform/README.md § OTS (no search indexes)](./terraform/README.md#ots-no-search-indexes).

`pd_snapshots` — full-table `GetRange` on the `snapshot_date` PK.

### Table schemas

#### `pd_holdings` — PK: `holding_id` (String, UUID)

| Attribute | Type | Notes |
|---|---|---|
| `name` | String | Required |
| `name_en`, `ticker`, `issuer`, `bank` | String | |
| `asset_type` | String | Common values: `fund` / `stock` / `structured_deposit` / `bond` / `etf`; stored data may also use `wealth_mgmt`, `life_insurance`, `pension`, `gold` |
| `risk_level` | Integer | 1–5 |
| `currency` | String | `CNY`, `USD`, `HKD` |
| `quantity`, `purchase_nav`, `current_nav` | Double | |
| `purchase_amount`, `current_value` | Double | |
| `unrealized_pnl`, `unrealized_pct` | Double | Stored computed |
| `cash_dividend`, `total_return`, `total_return_pct` | Double | Stored computed |
| `coupon_rate`, `knockin_level`, `autocall_level`, `strike_level` | Double | Structured products |
| `maturity`, `purchase_date` | String | YYYY-MM-DD |
| `scheduled_redeem_at` | String | YYYY-MM-DD; list reads auto-zero due holdings |
| `notes` | String | |
| `created_at`, `updated_at` | String | ISO 8601; see computed field policy |

Holdings with `current_value <= 0` are treated as redeemed and omitted from the list API and stats.

#### `pd_snapshots` — PK: `snapshot_date` (String, YYYY-MM-DD)

`total_value`, `total_pnl`, `total_dividend`, `total_return` (Double), `created_at` (String)

#### `pd_visits` — PK: `visit_id` (String, UUID)

`date`, `province`, `city`, `attraction`, `attraction_en`, `type` (`景点`/`美食`/`酒店`/`博物馆`/`购物`/`其他`), `country` (default `中国`), `rating` (1–5), `cost`, `cost_currency` (default `CNY`), `thoughts`, `highlights`, `tips`, `revisit` (0/1), `created_at`, `updated_at`, `deleted_at` (soft delete)

#### `pd_visit_images` — PK: `image_id` (String, UUID)

`visit_id`, `oss_url`, `width`, `height`, `description`, `created_at`, `deleted_at` (soft delete)

#### `pd_flights` — PK: `flight_id` (String, UUID)

`flight_date`, `airline`, `flight_number`, `departure_city`, `departure_time`, `arrival_city`, `arrival_time`, `distance_km`, `ticket_no`, `status` (default `已使用`), `created_at`

The dashboard API lists flights; it has no create/update/delete handlers.

#### `pd_trains` — PK: `train_id` (String, UUID)

`train_date`, `train_type`, `train_number`, `departure_station`, `departure_time`, `arrival_station`, `arrival_time`, `duration_minutes`, `seat_type`, `ticket_no`, `status` (default `已使用`), `created_at`

The dashboard API lists trains; it has no create/update/delete handlers.

#### `pd_movies` — PK: `douban_subject_id` (String)

`title_primary`, `title_alt`, `intro`, `user_rating` (1–5), `watched_date`, `movie_url`, `poster_url`, `comment_id`, `release_year`, `director`, `actors`, `country`, `language`, `duration_minutes`, `genres` (multi-value fields use ` / ` delimiter), `created_at`, `updated_at`

On Shanghai prod, posters are copied onto the public web bucket at `movies/posters/{douban_subject_id}.jpg` and served as `https://pd.huhansen.cn/movies/posters/...`. Workflows **Backfill movie posters** and **Sync poster URLs in OTS** maintain those objects. QA poster URLs follow whatever is stored in that stack’s `poster_url` column.

#### `www_songs` — PK: `song_id` (String)

`name`, `singers` (JSON array), `tags` (JSON array), `status` (`OK` / `HIDDEN`, derived so older public readers still hide tagged songs). Empty tags mean public. Tags `hidden` and `learning` omit the song from `www.huhansen.cn/songs`. IDs are generated as `r` + 5 alphanumeric characters when omitted.

### Computed field policy

On create/update, if `quantity` and `current_nav` are both set, `current_value = quantity * current_nav`. Then:

```
unrealized_pnl   = current_value - purchase_amount
unrealized_pct   = unrealized_pnl / purchase_amount * 100
total_return     = current_value - purchase_amount + cash_dividend
total_return_pct = total_return / purchase_amount * 100
```

`updated_at` changes on update only when `quantity`, `current_nav`, `current_value`, `purchase_amount`, or `cash_dividend` change.

Portfolio totals convert holdings to CNY with fixed display rates in `lib/portfolio-format.ts` (`USD 7.2`, `HKD 0.92`).

---

## API routes

Dashboard routes live under `app/api/`, deployed to FC. They require a session via `requireSession()` and return `401` if absent (hosted stacks). Auth.js routes are separate.

Client fetches use trailing slashes (`trailingSlash: true`).

### Portfolio

| Method | Path | Notes |
|---|---|---|
| GET/POST | `/api/portfolio/holdings` | GET returns `{ holdings, stats }` for active holdings; due scheduled redemptions run on list |
| PUT/DELETE | `/api/portfolio/holdings/[id]` | |
| POST | `/api/portfolio/holdings/[id]/redeem` | Body `{ immediate: true }` or `{ redeem_at: "YYYY-MM-DD" }` |
| GET/POST | `/api/portfolio/snapshots` | GET returns `{ snapshots }` |

Immediate redeem is allowed for `stock`, `etf`, and cash-like `bond` names (`活期` / `现金` / `货币` / money market / cash). Other products schedule a date. The UI currently lists holdings and redeems; create/update/delete are API-only.

### Travel

| Method | Path | Notes |
|---|---|---|
| GET/POST | `/api/travel/visits` | GET returns `{ visits, flights, trains, stats }` with images |
| PUT/DELETE | `/api/travel/visits/[id]` | PUT: `rating`, `date`, `attraction`, `city`, `province`, `thoughts`, `highlights`. DELETE is a soft delete |
| POST | `/api/travel/visits/[id]/images` | `multipart/form-data` (`file`, optional `width`/`height`/`description`). Max 15 MB. Types: jpeg/png/gif/webp/heic/heif |
| DELETE | `/api/travel/visits/[id]/images/[imageId]` | Soft delete; OSS object retained |
| GET | `/api/travel/flights` | `{ flights, stats }` |
| GET | `/api/travel/trains` | `{ trains, stats }` |

**Photo upload:** the browser POSTs the file to the images route. FC uploads server-side to `OSS_MEDIA_BUCKET` (the public web bucket) and writes the `pd_visit_images` row. Keys are `travel/images/<uuid>.<ext>`. The stored `oss_url` is a CDN URL on the stack origin (`https://pd.huhansen.cn/travel/images/...` or the QA equivalent).

### Movies

| Method | Path |
|---|---|
| GET/POST | `/api/movies` |
| PUT | `/api/movies/[doubanId]` |

GET returns `{ movies, stats }`. The UI can add movies; PUT is available on the API.

### Songs (dashboard)

| Method | Path |
|---|---|
| GET/POST | `/api/songs` |
| PUT/DELETE | `/api/songs/[id]` |

GET returns `{ songs }` including hidden/learning rows. Public listing is only on `www.huhansen.cn`.

### Public songs

| Method | Path | Auth |
|---|---|---|
| GET/HEAD | `https://www.huhansen.cn/api/songs` | None. FC `www-songs` returns listed songs as `{ id, name, singers }[]` |

---

## UI

Next.js App Router, Tailwind CSS, custom components. Dark theme. Nav tabs: Dashboard, Movies, Portfolio, Travel, Songs.

| Route | Key elements |
|---|---|
| **`/` Dashboard** | Welcome hub with links to the four modules |
| **`/portfolio/`** | NAV, PnL, return, defensive ratio (R1+R2), NAV history from snapshots, R1–R5 bars, bank/asset donuts; stale banner and red row marker if R4/R5 `updated_at` >30d or R3 >90d; amounts hidden until the eye toggle; redeem control |
| **`/travel/`** | Stats, China SVG map with province visits plus flight/train arcs, client-side search, timeline, add/edit/delete visits, photo upload/delete |
| **`/movies/`** | Add form, search/year/min-rating filters, poster grid, year (or decade) bars, top directors, five-star list |
| **`/songs/`** | Add/edit/delete, Learning/Hidden tags, visibility filters, search |

Module pages cache OTS JSON in `localStorage` (`lib/use-ots-cache.ts`, 60s TTL, 5 min poll while visible).

---

## Build model

```javascript
// next.config.mjs
// BUILD_TARGET=static → output: "export"
// BUILD_TARGET=api    → output: "standalone", skipTrailingSlashRedirect
// trailingSlash: true, images.unoptimized: true
```

- **Static UI:** `npm run build` (`scripts/build-static.mjs` stashes `app/api`) → sync `out/` to the web bucket
- **API:** `npm run build:api` then `npm run package:api` → `api.zip` with `bootstrap` + bundled Node linux-x64 → FC `custom.debian10`
- **Public songs function:** `functions/www-songs/` → FC `nodejs20`

API routes are excluded from static export. A local `Dockerfile` exists for optional container runs; production deploy uses the zip runtime.

---

## Migration

One-off SQLite → OTS scripts live under `scripts/` (`migrate_portfolio.py`, `migrate_travel.py`, `migrate_transit.py`, `migrate_movies.py`). They are not part of the runtime. Production tables already hold live data.

| Source | Target |
|---|---|
| `portfolio.db` | `pd_holdings`, `pd_snapshots` |
| `travel.db` | `pd_visits`, `pd_visit_images` + web-bucket photos |
| `flights.db` | `pd_flights`, `pd_trains` |
| `movies.db` | `pd_movies` |
