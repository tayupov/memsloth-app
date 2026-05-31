# memsloth app

The actual product, deployed at app.memsloth.com.
Separate codebase from the landing page (memsloth.com).

## What it is
A team memory layer for AI agents. Users connect their tools,
memsloth extracts structured memories, and exposes them to AI
agents (Claude, Cursor) via a hosted MCP server.

## MVP scope
- Claude integration (via MCP, bidirectional)
- Google Drive integration (per-workspace, folder-scoped)
- Team workspaces with shared memory
- Free (single user) and Team plans

## Tech stack
- Next.js (App Router), TypeScript
- Tailwind CSS v4
- PostgreSQL + pgvector + Prisma ORM
- NextAuth.js (v5) for auth
- OpenAI text-embedding-3-small for embeddings + gpt-4o-mini for extraction

## Database / Prisma rules
- Always use `prisma migrate dev --name <description>` when changing the schema — never `prisma db push` (it updates the DB silently without writing a migration file, causing migrations to fall out of sync)
- DB is Supabase (hosted Postgres). Supabase pre-installs extensions (pgcrypto, uuid-ossp, pg_stat_statements, supabase_vault) that Prisma treats as "drift" — this is harmless and expected
- `migrate dev` on Supabase can loop on extension drift. If it does, use `--create-only` to generate the migration file without running it, review the SQL, then apply with `prisma migrate deploy`
- If you need a clean slate: run `prisma migrate reset` (replays all migrations including the hand-authored HNSW index — do NOT use `prisma db push` alone, it skips migration files)
- Custom indexes (e.g. HNSW on Memory.embedding, MemoryCluster.centroid) are hand-authored in migration SQL — Prisma cannot generate non-btree index types. Create the migration file manually and apply with `prisma migrate deploy`
- On Supabase, `migrate dev` and `--create-only` both fail on the shadow DB due to missing `extensions` schema. Write migration SQL by hand and apply directly with `prisma migrate deploy`

## Auth
- NextAuth.js with Google provider, JWT session strategy
- Every route is protected — no public pages in this app (except /onboarding)
- JWT callback resolves workspaceId + workspaceName from WorkspaceMembership on
  each sign-in and whenever workspaceId is absent from the token (covers post-onboarding)
- MCP auth uses OAuth 2.1 + PKCE

## MCP server
- Lives at /api/mcp (POST)
- Hosted endpoint — users add https://app.memsloth.com/api/mcp
  in Claude Settings → Connectors. No config files, no token copying.
- Three tools: save_memory, search_memories, list_recent_memories
- Auth: OAuth 2.1 + PKCE, access token resolved to workspaceId on
  every request

## OAuth 2.1 implementation
memsloth acts as both authorization server and resource server.

Endpoints:
  GET  /.well-known/oauth-authorization-server  — metadata discovery
  POST /oauth/register                          — dynamic client registration
  GET  /oauth/authorize                         — authorization (consent screen)
  POST /oauth/token                             — code → access + refresh token

Flow:
  1. Claude hits /.well-known/oauth-authorization-server
  2. Claude POSTs to /oauth/register → gets client_id
  3. Claude generates PKCE code_verifier + S256 code_challenge
  4. Claude opens browser to /oauth/authorize
     → if user not logged in: redirect to NextAuth login first
     → if logged in: show consent screen
  5. User approves → server issues auth code, redirects to Claude
  6. Claude POSTs to /oauth/token with code + code_verifier
  7. Claude receives access_token + refresh_token
  8. All MCP requests carry Authorization: Bearer <access_token>
  9. /api/mcp validates token, resolves userId + workspaceId

DB models added: OAuthClient, OAuthCode, OAuthToken
apiKey removed from User — OAuth tokens replace it entirely

Security requirements:
  - PKCE S256 required on all flows
  - Auth codes expire after 10 minutes, single use
  - Access tokens expire after 1 hour
  - Refresh tokens expire after 30 days
  - All endpoints HTTPS only in production
  - state parameter validated to prevent CSRF

## Memory pipeline
Two phases, deliberately decoupled:

Phase 1 — ingest (synchronous, happens on save_memory call):
  - Upsert RawDocument by (workspaceId, sourceType, sourceId); skip if content is unchanged
  - Only resets processedAt when content differs — prevents duplicate memories on re-sync
  - Fast, no LLM calls in the request path

Phase 2 — process (async, two triggers):
  - Trigger A: fire-and-forget fetch to /api/process at end of save_memory (tools.ts)
    → memories available within seconds of saving
  - Trigger B: hourly GitHub Actions cron (.github/workflows/cron.yml) as catch-up sweep for failures
  - Queries RawDocuments where processedAt IS NULL
  - For each: two sequential LLM calls (both gpt-4o-mini) over the raw document content:
      Call 1 — insight extraction → [{content, tags}]
        For each insight: embed → insert Memory row → link via MemorySource
        Prompt extracts only as many insights as genuinely present — no redundant splits
      Call 2 — entity extraction → [{name, type}] (skipped if Call 1 produced no memories)
        For each entity: upsert Entity row → create MemoryEntity links to all memories from this run
        Failure on Call 2 (or per-entity) is caught and logged — never blocks memory insertion
  - Stamps processedAt on RawDocument when done
  - Processing is restartable — if it fails, row stays unprocessed and retries on next trigger

Embedding model: OpenAI text-embedding-3-small (1536 dimensions)
Search: pgvector cosine similarity filtered by workspaceId

## Entity extraction

Entity types: PERSON | PROJECT | COMPANY | TECHNOLOGY | LOCATION (EntityType enum)

Schema:
  - Entity — id, workspaceId, name, type; @@unique([workspaceId, name, type]); @@index([workspaceId, type])
  - MemoryEntity — join table between Memory and Entity; @@unique([memoryId, entityId])

Name normalisation: trim + collapse internal whitespace only. Casing preserved as returned by
the LLM (prompt instructs official casing). The unique key is case-sensitive — "OpenAI" and
"openai" would be two rows. No fuzzy merge implemented.

Entity extraction logic lives in src/lib/memory/entities.ts (extractAndLinkEntities).
Called from processDocument in src/lib/memory/process.ts after memories are inserted.

### Entity API routes
  GET /api/memories/entities          — all entities for workspace grouped by type, each with memoryCount
                                        optional ?type=PERSON|PROJECT|COMPANY|TECHNOLOGY|LOCATION filter
                                        returns 400 for unknown type
  GET /api/memories/entities/[id]     — entity metadata + linked memories paginated (?page, ?limit, default 20)
                                        returns { entity, memories, total }
  GET /api/memories/entities/graph    — co-occurrence graph data: nodes (all entities with memoryCount)
                                        + edges (entity pairs sharing ≥2 memories, weight = shared count)
                                        edge query capped at 300; built for future graph visualisation
  All routes: any workspace member, no role restriction.


## Workspace membership & onboarding

Schema uses a WorkspaceMembership join table (not a bare FK on User).
User has no direct workspaceId field — membership is resolved at auth time.

### Data model
- `WorkspaceMembership` — userId + workspaceId + role + status + invite provenance
- `WorkspaceInvite` — email + token + expiresAt + acceptedAt; unique on (email, workspaceId)
- `MemberRole` enum: OWNER | ADMIN | MEMBER
- `MemberStatus` enum: ACTIVE | SUSPENDED
- `IntegrationType` enum: MCP_CLAUDE | GOOGLE_DRIVE | SLACK

### Session
JWT callback resolves the first ACTIVE membership for the user and writes
`workspaceId` and `workspaceName` into the token. Role is NOT stored in the
session — it is fetched on demand in API routes that need it.

### Business rules (enforced at application layer)
- A user belongs to exactly one workspace
- Workspace creator is always OWNER — role cannot be changed or removed
- Only OWNER and ADMIN can invite users, manage integrations, see user list
- Memories contributed by a removed/suspended user stay in the workspace
- Invites expire after 2 days
- An invite token is single-use — acceptedAt is stamped on redemption
- Re-inviting the same email to the same workspace upserts the existing invite
  (resets expiresAt + clears acceptedAt) rather than creating a duplicate

### Onboarding flow
New user after Google OAuth (`/onboarding`):
  1. No workspace → two server-action forms: "Create workspace" or "I have an invite"
  2. Create: name workspace → Workspace + WorkspaceMembership(role: OWNER) in one tx
  3. Join: paste invite token → validate email match, expiry, single-use →
     WorkspaceMembership(role: MEMBER) + stamp acceptedAt in one tx

### Invite email
Sent via Resend on every POST /api/workspace/members call (new invite or re-invite).
- From: invites@memsloth.com
- Template: inviter name, workspace name, CTA button → https://app.memsloth.com/onboarding?token=<token>
- Fire-and-forget — email failure is logged but does not fail the API response
- The invite row is the source of truth; the email is best-effort delivery

### Member management API (ADMIN+ only)
  GET    /api/workspace/members          — list all members with name/email/role/status
  POST   /api/workspace/members          — invite by email; sends invite email; returns token + inviteUrl + expiresAt
  PATCH  /api/workspace/members/[id]     — change role (MEMBER ↔ ADMIN, never OWNER)
  DELETE /api/workspace/members/[id]     — body: { action: "suspend"|"activate"|"remove" }

### Integrations management API (ADMIN+ only)
  DELETE /api/workspace/integrations     — revoke MCP_CLAUDE OAuth tokens
    body: { type: "MCP_CLAUDE", userId? }
    if userId provided: revoke only that member's tokens
    otherwise: revoke all active workspace members' tokens

  GET    /api/integrations/google-drive/connect       — initiates Google OAuth flow (redirects to Google)
  GET    /api/integrations/google-drive/callback      — handles OAuth callback, upserts Integration row,
                                                         fires initial sync via after()
  DELETE /api/integrations/google-drive/disconnect    — deletes Integration row
  PATCH  /api/integrations/google-drive/folders       — body: { folders: [{id, name}] }; saves folder list
                                                         to Integration.config.folders
  GET    /api/integrations/google-drive/picker-token  — returns (refreshed) access token for Google Picker
  POST   /api/integrations/google-drive/sync          — fire-and-forget sync; ingests modified files then
                                                         triggers /api/process
  GET    /api/integrations/google-drive/sync          — same, but requires CRON_SECRET (used by GitHub Actions cron)

### Admin UI
- `/settings/members` — unified list of active members and pending invites; members show
  name + email + role badge + actions (role change, suspend/activate, remove); pending
  invites show email + "invited" label; invite form sends email via Resend
- `/settings/integrations` — per-member Claude MCP connection status with per-member token
  revocation; Google Drive connection with folder picker and disconnect button

### IntegrationType notes
- MCP_CLAUDE — tokens live in OAuthToken table (per user); Integration table not used
- GOOGLE_DRIVE — one Integration row per workspace; tokens + folder list in Integration.config
- SLACK — in enum, no implementation yet

## Google Drive integration

One Integration row per workspace (enforced by @@unique([workspaceId, type])).
Only ADMIN+ can connect, configure, or disconnect.

### Integration.config shape
```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "expiresAt": "2026-...",
  "lastSyncAt": "2026-...",
  "folders": [{ "id": "...", "name": "Team Knowledge Base" }]
}
```

### OAuth flow
Uses the same Google OAuth client as NextAuth (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).
CSRF protection via a short-lived httpOnly cookie (`gdrive_oauth_state`).
Scopes: `https://www.googleapis.com/auth/drive.readonly`, `access_type: offline`.
Redirect URI: /api/integrations/google-drive/callback

### Folder picker
Client-side via Google Picker API (gapi). Requires NEXT_PUBLIC_GOOGLE_PICKER_API_KEY
(browser API key, restricted to Picker API). Picker token fetched from /picker-token
endpoint rather than stored on the client. Multi-select; folders accumulate — removing
one PATCHes the updated list immediately.

### Sync behaviour
- Skips entirely if config.folders is empty — nothing syncs until folders are configured
- Queries Drive for files modified since config.lastSyncAt (epoch on first run)
- modifiedTime filter uses RFC 3339 without milliseconds (Drive rejects `.000Z` format)
- Filters to direct children of each configured folder (`'folderId' in parents`)
- supportsAllDrives + includeItemsFromAllDrives enabled — Shared/Team Drive files included
- Supported MIME types: Google Docs (exported as text/plain), text/plain, text/markdown
- Office formats (.docx, .xlsx) must be converted to Google Docs/Sheets in Drive to be picked up
- Upserts each file as RawDocument(sourceType: "GOOGLE_DRIVE", sourceId: file.id)
- Feeds into the standard memory pipeline — no duplicate pipeline logic
- Token auto-refreshed if expiry is within 5 minutes
- Two triggers: fire-and-forget POST after OAuth connect; hourly GitHub Actions cron (.github/workflows/cron.yml)

### Env vars
  GOOGLE_CLIENT_ID          — Google OAuth client ID (shared with NextAuth login)
  GOOGLE_CLIENT_SECRET      — Google OAuth client secret (shared with NextAuth login)
  NEXT_PUBLIC_GOOGLE_PICKER_API_KEY — browser API key for Google Picker widget

## Notion integration

One Integration row per workspace (same pattern as Google Drive and Slack).
Only ADMIN+ can connect, configure, or disconnect. Team plan only.

### Integration.config shape
```json
{
  "accessToken": "...",
  "botId": "...",
  "notionWorkspaceId": "N...",
  "notionWorkspaceName": "Acme Co.",
  "notionWorkspaceIcon": "https://...",
  "lastSyncAt": "2026-..."
}
```

### OAuth flow
Notion OAuth 2.0 (standard code flow, no PKCE — Notion does not require it).
CSRF protection via short-lived httpOnly cookie (`notion_oauth_state`).
Scopes: none explicitly — Notion grants access to pages the user selects during
the Notion-hosted consent screen. Access is page-granular and chosen at auth time.
Authorization URL: https://api.notion.com/v1/oauth/authorize
Token URL: https://api.notion.com/v1/oauth/token (HTTP Basic auth with client credentials)
Redirect URI: /api/integrations/notion/callback

After OAuth completes, the callback redirects to /settings/integrations.
The connected card shows the Notion workspace name and a Disconnect button.
No in-app page picker — page access is managed entirely via Notion's own OAuth consent screen.

### Sync behaviour
- On every sync, calls the Notion Search API to fetch all pages the integration has access to
  (up to 200); access is determined by what the user shared during Notion OAuth consent
- For each accessible page: fetches block content via
  GET https://api.notion.com/v1/blocks/{pageId}/children (paginated, cursor-based)
- Block content is flattened to plain text: paragraph, heading_1/2/3, bulleted_list_item,
  numbered_list_item, quote, callout, toggle, code extracted; unsupported block types skipped
- Each page becomes one RawDocument; content is prefixed with `# <page title>` for extraction context
- Re-sync looks up by (workspaceId, sourceType, sourceId); skips reprocessing if content is unchanged, resets processedAt only when content differs
- sourceType: "NOTION", sourceId: page.id (the Notion page UUID)
- lastSyncAt is updated after each successful sync run
- Access tokens are long-lived (Notion bot tokens do not expire); no refresh logic needed
- Feeds into standard memory pipeline — no duplicate extraction logic
- Two triggers: fire-and-forget POST after OAuth connect; GitHub Actions cron

### API routes
  GET    /api/integrations/notion/connect      — initiates Notion OAuth flow (redirects to Notion)
  GET    /api/integrations/notion/callback     — handles OAuth callback, upserts Integration row,
                                                 fires initial sync, redirects to /settings/integrations
  DELETE /api/integrations/notion/disconnect   — deletes Integration row
  POST   /api/integrations/notion/sync         — runs syncNotion for all workspaces (no auth check,
                                                 called by cron or fire-and-forget)
  GET    /api/integrations/notion/sync         — same, but requires CRON_SECRET

### Env vars
  NOTION_CLIENT_ID       — Notion OAuth app client ID
  NOTION_CLIENT_SECRET   — Notion OAuth app client secret

## Slack integration

One Integration row per workspace (same pattern as Google Drive).
Only ADMIN+ can connect, configure, or disconnect. Team plan only.

### Integration.config shape
```json
{
  "accessToken": "...",
  "teamId": "T...",
  "teamName": "Acme Co.",
  "lastSyncAt": "2026-...",
  "channels": [{ "id": "C...", "name": "engineering" }]
}
```

### OAuth flow
Slack OAuth 2.0 (not PKCE — Slack's own flow).
CSRF protection via short-lived httpOnly cookie (`slack_oauth_state`).
Scopes: `channels:history`, `channels:join`, `channels:read`, `groups:history`, `groups:read`, `users:read`.
Redirect URI: /api/integrations/slack/callback

After OAuth completes, the callback redirects to /settings/integrations?slack=setup.
The IntegrationsClient detects this param on mount, auto-opens the channel picker modal,
and clears the param via router.replace.

### Channel picker
Client-side modal (SlackChannelPicker component) populated from GET /api/integrations/slack/channels-list,
which calls Slack's conversations.list API using the stored access token.
Modal has a search input and scrollable channel list. Selecting a channel closes the modal immediately.
Channels accumulate — removing one PATCHes the updated list.

Public channels only appear (private channels appear only if the bot was already manually invited).
The channel picker modal title shows the Slack team name: "Add channel — Acme Co. on Slack".

### Sync behaviour
- Skips entirely if config.channels is empty — the fire-and-forget after OAuth connect is therefore
  a no-op on initial connect (no channels configured yet)
- Sync fires after channels are saved (PATCH /api/integrations/slack/channels) via after() if a
  channel was added (not on removal, since sync is additive)
- Queries Slack conversations.history for each channel with oldest = lastSyncAt as Unix seconds
  (oldest = "0" on first run to fetch full history)
- If the bot is not in a public channel, calls conversations.join automatically then retries
- For any message with reply_count > 0, fetches the full thread via conversations.replies
- Each thread (or standalone message) becomes one RawDocument
- sourceType: "SLACK", sourceId: "channelId-messageTs" (e.g. "C0B4B38R0S3-1234567890.123456")
- Message content formatted as "DisplayName: message text" per line, joined by newlines.
  User IDs resolved to display names via users.info (deduplicated, parallel fetches, falls back
  to raw user ID on failure)
- Upserts by (workspaceId, sourceType, sourceId) — re-running overwrites content
- Feeds into standard memory pipeline — no duplicate extraction logic
- Token does not expire (Slack bot tokens are long-lived); no refresh logic needed
- Two triggers: fire-and-forget via after() when channels are saved; GitHub Actions cron

### Known limitation — thread replies after lastSyncAt
conversations.history only surfaces thread parents by their original post timestamp, not by
when they last received a reply. If a thread was created before lastSyncAt but gets new replies
after it, those replies won't be picked up until a full re-sync (e.g. if lastSyncAt is reset).
Fixing this would require storing per-thread reply counts and querying conversations.replies for
any thread where the stored count is stale — not currently implemented.

### API routes
  GET    /api/integrations/slack/connect
  GET    /api/integrations/slack/callback       — redirects to /settings/integrations?slack=setup
  DELETE /api/integrations/slack/disconnect
  PATCH  /api/integrations/slack/channels       — fires sync via after() if a channel was added
  GET    /api/integrations/slack/channels-list
  POST   /api/integrations/slack/sync           — runs syncSlack for all workspaces (no auth)
  GET    /api/integrations/slack/sync           — requires CRON_SECRET

### Env vars
  SLACK_CLIENT_ID       — Slack app client ID
  SLACK_CLIENT_SECRET   — Slack app client secret


## Semantic clustering

Groups workspace memories into semantically coherent clusters using k-means++ over
the existing pgvector embeddings. Clusters are labelled by GPT-4o-mini.

### Algorithm
- Load all memories with non-null embeddings for the workspace via raw SQL
- Skip if fewer than 6 memories (not enough signal)
- k = clamp(round(sqrt(count / 2)), 3, 20)
- k-means++ initialisation: first centroid random, subsequent ones with probability ∝
  squared cosine distance from nearest existing centroid
- Cosine distance; all vectors pre-normalised once (dot product = cosine similarity)
- Up to 50 iterations; stops early if max centroid shift < 0.001
- Label each cluster via gpt-4o-mini using up to 6 nearest memories as context
- **Atomic swap**: all k-means computation and all LLM calls complete before any DB write.
  A single `$transaction` then deletes old clusters, inserts new ones, and batch-updates
  `Memory.clusterId`. The unavailability window collapses to one transaction commit.

### Where it lives
- `src/lib/memory/cluster.ts` — `buildClustersForWorkspace(workspaceId)`

### Triggers
- Hourly GitHub Actions cron (`.github/workflows/cron.yml`, `clusters-rebuild` job, runs
  after `process`) → GET /api/memories/clusters/rebuild with CRON_SECRET, rebuilds all workspaces
- Manual: POST /api/memories/clusters/rebuild with { workspaceId } — rebuilds one workspace

### Rebuild API route
  GET  /api/memories/clusters/rebuild   — rebuilds clusters for all workspaces; requires CRON_SECRET (cron)
  POST /api/memories/clusters/rebuild   — body: { workspaceId }; rebuilds a single workspace

### HNSW index
`MemoryCluster.centroid` has a hand-authored HNSW index in migration
`20260523000003_add_cluster_centroid_hnsw`. Pattern is identical to the
`memories_embedding_hnsw` index on `Memory.embedding`.

### Schema
- `MemoryCluster` — id, workspaceId, label, description, centroid vector(1536), timestamps
- `Memory.clusterId` — nullable FK → MemoryCluster, ON DELETE SET NULL

### Cluster API route
  GET /api/memories/clusters   — all clusters for workspace with memoryCount and topEntities
                                  topEntities: top 5 entities by frequency within each cluster's memories
                                  each entity has id, name, type
                                  any workspace member, no role restriction


## Memory exploration UI (/projects)

The `/projects` page (titled "Memory" in the UI) is the primary memory exploration surface.
It is a client component (`"use client"`) that holds shared filter state.

### Layout
Two-column grid (md:grid-cols-2, gap-6). Left: cluster list. Right: entity browser.

### Components
All live in `src/app/(app)/projects/`:

- `entityColors.ts` — shared TYPE_COLORS, TYPE_LABELS, TYPE_ORDER constants used by all components.
  Colour scheme:
    PERSON:     purple  (#7F77DD fill, #EEEDFE light bg, #3C3489 dark text)
    PROJECT:    teal    (#1D9E75 fill, #E1F5EE light bg, #085041 dark text)
    COMPANY:    amber   (#EF9F27 fill, #FAEEDA light bg, #633806 dark text)
    TECHNOLOGY: blue    (#378ADD fill, #E6F1FB light bg, #0C447C dark text)
    LOCATION:   coral   (#D85A30 fill, #FAECE7 light bg, #712B13 dark text)

- `ClusterList.tsx` — fetches GET /api/memories/clusters; shows cluster cards with label,
  memory count pill, description, and entity chips coloured by type. Clickable cards with
  selected-state border. Skeleton + empty state.

- `EntityBrowser.tsx` — fetches GET /api/memories/entities; type-filter pills (All / People /
  Projects / Companies / Technologies / Locations); entities grouped by type with proportional
  mini-bar and memory count; rows navigate to /memories/entities/[id]. Receives activeType +
  setActiveType from the page. Each type group collapses to 4 entities with a "+ N more" /
  "Show less" toggle when showing all types; no collapse when a specific type is filtered.



## Open tasks
- Co-occurrence graph: `/api/memories/entities/graph` route exists; UI component was removed
  (looked broken). Needs a fresh implementation before being added back to /projects.
- Entity name normalisation is case-sensitive — "OpenAI" and "openai" produce separate rows.
  Consider citext column or lowercasing before upsert to deduplicate across casing variants.
- Memory search, browse, and delete UI (individual memory management)