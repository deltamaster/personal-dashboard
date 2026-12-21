# Personal Dashboard

Personal dashboard for portfolio tracking, travel logs, a movie watchlist, and the public song list — single-user, hosted on Alibaba Cloud.

**Status:** Portfolio, travel, movies, and songs are implemented. See [docs/SETUP.md](./docs/SETUP.md) for provisioning and deploy.

## Features

- **Portfolio** — NAV, PnL, risk allocation (R1–R5), staleness alerts, redemption, amount privacy toggle
- **Travel** — Visits, flights, trains, China map, CDN-served photo gallery
- **Movies** — Douban-linked log with ratings and director stats
- **Songs** — Signed-in editor for the public playlist at [www.huhansen.cn/songs](https://www.huhansen.cn/songs)
- **Public tools** — Browser-only utilities at [www.huhansen.cn/tools](https://www.huhansen.cn/tools) (X.509 parser, image crop/compress)

The public personal site lives at [www.huhansen.cn](https://www.huhansen.cn).

## Documentation

| Document | Purpose |
|---|---|
| [AGENTS.md](./AGENTS.md) | **Start here** — constraints, architecture, env vars, agent checklist |
| [TECHNICAL_SPEC.md](./TECHNICAL_SPEC.md) | Auth, OTS schemas, API routes, UI |
| [docs/SETUP.md](./docs/SETUP.md) | **Manual steps** — Azure, Alibaba, GitHub secrets |
| [docs/deployment.md](./docs/deployment.md) | Alibaba Cloud provisioning and deploy |
| [terraform/README.md](./terraform/README.md) | Terraform stacks, CDN/DNS, OTS |
| [public-site/LAYOUT.md](./public-site/LAYOUT.md) | Public site hero layout |

## Quick facts

- **User:** `huhansen318@hotmail.com` (personal Microsoft account only)
- **Dashboard:** [pd.huhansen.cn](https://pd.huhansen.cn) (prod) · [pd-qa.huhansen.com](https://pd-qa.huhansen.com) (QA) — CDN routes static assets to OSS and `/api/*` to FC
- **Public site:** [www.huhansen.cn](https://www.huhansen.cn)
- **Cost model:** No always-on compute; FC billed per invocation only
