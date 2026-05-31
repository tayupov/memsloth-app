# memsloth

**A team memory layer for AI agents.**

Connect your tools, and memsloth extracts structured memories from their content
and exposes them to AI agents (Claude, Cursor, …) through a hosted
[MCP](https://modelcontextprotocol.io) server. Your agents get durable, shared
context about your team — people, projects, decisions — without you pasting it in
every time.

Hosted at [app.memsloth.com](https://app.memsloth.com). This repository is the
application itself, and can be self-hosted (see [Setup](#setup)).

> The marketing site ([memsloth.com](https://memsloth.com)) lives in a separate
> repository.

---

## How it works

1. **Connect a source** — Claude (via MCP), Google Drive, Slack, or Notion.
2. **Ingest** — content is upserted as `RawDocument`s, deduplicated by source.
3. **Process** (async) — for each document, two `gpt-4o-mini` calls extract
   discrete *insights* and *entities*. Insights are embedded
   (`text-embedding-3-small`, 1536-dim) and stored as `Memory` rows; entities
   (people, projects, companies, technologies, locations) are linked.
4. **Cluster** — memories are grouped into semantically coherent clusters with
   k-means++ over the embeddings, each labelled by an LLM.
5. **Retrieve** — agents query memories over MCP with `search_memories`,
   `save_memory`, and `list_recent_memories`. Search is pgvector cosine
   similarity scoped to the workspace.

## Features

- **Hosted MCP server** at `/api/mcp` with OAuth 2.1 + PKCE — add the URL in
  Claude's connector settings, no config files or token copying.
- **Integrations**: Claude (bidirectional MCP), Google Drive (folder-scoped),
  Slack (channel-scoped), Notion (page-granular).
- **Team workspaces** with shared memory, roles (owner/admin/member), and email
  invites.
- **Entity extraction** and a **co-occurrence graph** API.
- **Semantic clustering** of memories.
- A **memory exploration UI** at `/projects`.

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + TypeScript
- [Tailwind CSS](https://tailwindcss.com) v4
- PostgreSQL + [pgvector](https://github.com/pgvector/pgvector) via
  [Prisma](https://www.prisma.io)
- [NextAuth.js](https://authjs.dev) v5 (Google provider, JWT sessions)
- [OpenAI](https://platform.openai.com): `text-embedding-3-small` (embeddings),
  `gpt-4o-mini` (extraction)
- [Resend](https://resend.com) for transactional email

Requires **Node.js 20+** (developed on Node 24).

---

## Setup

### 1. Prerequisites

- Node.js 20 or newer
- A PostgreSQL database with the **pgvector** extension available
  ([Supabase](https://supabase.com) works out of the box)
- An [OpenAI API key](https://platform.openai.com/api-keys)
- A [Google OAuth client](https://console.cloud.google.com/apis/credentials)
  (required — it powers both login and the Drive integration)
- Optional: [Resend](https://resend.com) (invite emails),
  [Slack](https://api.slack.com/apps) and
  [Notion](https://www.notion.so/my-integrations) apps for those integrations

### 2. Install

```bash
git clone https://github.com/tayupov/memsloth-app.git
cd memsloth-app
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Fill in `.env` — see the comments in
[`.env.example`](.env.example) for what each variable is and where to get it.
At minimum you need `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `APP_URL`,
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `OPENAI_API_KEY`.

### 4. Set up the database

```bash
npx prisma migrate deploy   # apply all migrations (incl. hand-authored HNSW indexes)
npx prisma generate
```

> **Prisma notes.** Custom index types (HNSW on `Memory.embedding` and
> `MemoryCluster.centroid`) are hand-authored in migration SQL because Prisma
> cannot generate non-btree indexes. When changing the schema, use
> `prisma migrate dev --name <description>` — never `prisma db push` (it skips
> writing migration files). On Supabase, pre-installed extensions show up as
> harmless "drift"; if `migrate dev` loops on it, use `--create-only`, review the
> SQL, then apply with `prisma migrate deploy`.

### 5. Run

```bash
npm run dev      # http://localhost:3000
```

Sign in with Google, create a workspace in onboarding, then connect a source.

### Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | `prisma generate` + production build |
| `npm run start` | Start the production server |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:generate` | Regenerate the Prisma client |

---

## Connecting Claude (MCP)

In Claude, go to **Settings → Connectors** and add your deployment's MCP URL:

```
https://<your-app>/api/mcp
```

Claude walks through the OAuth 2.1 + PKCE flow (dynamic client registration,
consent screen, token exchange). Once connected, Claude can call `save_memory`,
`search_memories`, and `list_recent_memories`. memsloth acts as both the OAuth
authorization server and resource server.

## Background jobs (cron)

Sync and processing run on a schedule via GitHub Actions
([`.github/workflows/cron.yml`](.github/workflows/cron.yml)), hourly. The jobs
hit `GET` endpoints (`/api/process`, the per-integration `/sync` routes, and
`/api/memories/clusters/rebuild`) authenticated with `CRON_SECRET`.

To enable on a fork, set these in your repo's Actions settings:

- **Variable** `APP_URL` — your deployment's base URL
- **Secret** `CRON_SECRET` — must match the `CRON_SECRET` in your app's env

(Memories from `save_memory` are also processed near-instantly via a
fire-and-forget call, independent of the cron.)

## Architecture

For a deeper tour of the data model, the memory pipeline, the OAuth 2.1
implementation, each integration's sync behaviour, and the clustering algorithm,
see [`CLAUDE.md`](CLAUDE.md).

## Security

See [`SECURITY.md`](SECURITY.md) for the vulnerability disclosure policy and
self-hosting hardening notes.

## License

Licensed under the [Apache License 2.0](LICENSE).
