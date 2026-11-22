# Sentence Selection

A deterministic multi-source retrieval engine. A query is decomposed into independent research prompts. Each prompt retrieves candidate sentences, an LLM selects exactly one sentence ID, and gates reject invalid output. The app renders selected sentences with exact source offsets and citations.

The model never writes prose. It only returns `{"selected":"<id>"}`.

## Stack

- pnpm 12 workspaces + Turborepo, TypeScript 5.9, zod (Bun 1.3.12 runs the API)
- Hono API, OpenAI-compatible chat completions (Groq, NVIDIA NIM, OpenAI)
- Drizzle ORM on libSQL, Turso for hosted storage
- Expo SDK 58, Expo Router, React 19, React Native 0.88
- Next.js 16 web app, Tamagui 3 shared UI, Uno CSS web layout
- assistant-ui web and native runtimes
- Vitest, Biome 2
- IxDF interaction foundation in `@repo/ui` (five dimensions, seven universal-design principles)

## Quick start

Requires pnpm 12 and Bun 1.3.12 (the API runs on Bun; everything else is pnpm).

```sh
pnpm install
pnpm dev
```

Copy `.env.example` to `.env.local` and fill the keys you have. The API listens on `http://localhost:8787`. `LLM_PROVIDER=auto` checks `LLM_API_KEY`, then `GROQ_API_KEY`, then `NVIDIA_NIM_API_KEY`, then `GEMINI_API_KEY`; without a key it uses a deterministic mock provider. `SOURCE_ADAPTERS=exa,tavily` turns on live retrieval. `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` switch storage from the local libSQL file to Turso; migrations run at startup. Links inside the query are only fetched when `LINK_FETCH_ENABLED=true` (default false); either way they appear in `meta.links[]` with an explicit status.

Start the Next.js web app in a second terminal:

```sh
pnpm dev:web
```

The Expo web surface stays available as `pnpm dev:expo-web`. Both read from the same Hono API; the Next app uses `NEXT_PUBLIC_API_URL` (default `http://localhost:8787`).

Or start the native app and press `i` for iOS or `a` for Android:

```sh
pnpm dev:app
```

The native app derives the API host from Expo's `hostUri`. Set `EXPO_PUBLIC_API_URL` to override it. Expo inlines `EXPO_PUBLIC_*` variables at build time.

For a static web build:

```sh
pnpm -C apps/app export:web
```

The output is `apps/app/dist`. Expo uses `web.output: "single"`, so the host must rewrite unknown paths to `index.html`. The generated asset paths are absolute (`/_expo/...`).

## Commands

| Command                | Effect                               |
| ---------------------- | ------------------------------------ |
| `pnpm dev`            | API with watch mode                    |
| `pnpm dev:web`        | Next.js web dev server                 |
| `pnpm dev:expo-web`   | Expo web dev server                    |
| `pnpm dev:app`        | Expo native dev server                 |
| `pnpm start`          | API without watch mode                 |
| `pnpm benchmark`      | Strategy matrix over the mock corpus   |
| `pnpm db:generate`    | Generate a Drizzle migration           |
| `pnpm tokens:generate`| Mirror Carbon tokens into `@repo/ui`   |
| `pnpm css:generate`   | Rebuild the committed Uno CSS file     |
| `pnpm css:check`      | Regenerate and diff the CSS file       |
| `pnpm test`           | Vitest suite                           |
| `pnpm typecheck`      | Typecheck all five JS packages         |
| `pnpm lint`           | Biome, zero warnings                   |
| `pnpm build:web`      | Next.js production build               |
| `pnpm verify`         | All gates, including both web builds   |
| `pnpm format`         | Biome write                            |
| `pnpm format:check`   | Biome check                            |
## Architecture

```
packages/core   Domain types, contracts, decomposition, indexing,
                ranking, strategies, gates, pipeline, benchmark
packages/ui     Tamagui config/provider, mirrored Carbon tokens,
                IxDF interaction foundation, universal primitives
apps/api        Hono routes, LLM provider, source adapters, Drizzle
                schema and repository, rejection log, benchmark CLI
apps/app        Expo web and native UI, assistant-ui thread-list and
                history adapters, API client, retrieval context
apps/web        Next.js web surface, Uno layout, typed API client
apps/engine     Python verified-computation sidecar (no JS manifest)
```

Dependency direction is one-way: `apps/* → packages/*` only. `@repo/app` consumes `@repo/ui` through one isolated `dev-ui` route; no existing screen was migrated. Full rules in `docs/architecture.md`.

Request flow:

1. `POST /api/select` validates the request.
2. The query is decomposed into at most five standalone prompts.
3. Each adapter searches for every prompt in parallel.
4. Sources are normalized, deduplicated, and split into offset-preserving sentences.
5. The strategy chooses a candidate set for each prompt.
6. The LLM returns one candidate ID per prompt.
7. Gates validate parse, shape, membership, uniqueness, and grounding.
8. Selected sentences become results; rejected prompts keep a public gate code. Full rejection records go to `rejections.jsonl`.
9. With a `threadId`, the run and its response are stored in Drizzle; the app's thread list and message history load from the same tables.

Candidate selection:

| Strategy        | Rule                                                              |
| --------------- | ----------------------------------------------------------------- |
| `none`          | All candidates, capped at 120                                     |
| `lexical_floor` | Candidates at or above 90% of the top lexical score, capped at 80 |
| `top_k_lexical` | Top `topK` candidates, default 10, maximum 50                     |

## Gates

| Gate               | Failure                                         |
| ------------------ | ----------------------------------------------- |
| `G0_NO_CANDIDATES` | Retrieval returned no candidates                |
| `G1_PARSE`         | Output is not JSON                              |
| `G1_SHAPE`         | Output is not exactly `{"selected":"<id>"}`     |
| `G3_UNIQUENESS`    | Candidate IDs are not unique                    |
| `G2_MEMBERSHIP`    | Selected ID is not in the candidate set         |
| `G4_GROUNDING`     | Sentence shares no content term with the prompt |
| `G5_RUNTIME`       | Infrastructure failed for this prompt only      |

The API applies the gates in code order — `G1_PARSE → G1_SHAPE → G3_UNIQUENESS → G2_MEMBERSHIP → G4_GROUNDING`. A prompt whose retrieval, selection, or gate layer throws resolves to `G5_RUNTIME` and is isolated: sibling prompts still return their outcomes, and a full infra failure answers HTTP 200 with every outcome `rejected` (never a run-fatal 503). Empty decomposition downgrades to single-prompt `fallback` with `meta.degraded`.

Rejection records include the query, prompt, strategy, candidate IDs, gate, message, and truncated raw model output. Raw output is logged, never returned by the API. The sink is non-blocking with a bounded buffer; drops are reported as `rejectionSinkDrops` in the `run_summary` diagnostic line (one JSON line per run: requestId, durationMs, decomposedBy, degraded, adapters, counts, links, persisted, rejectionSinkDrops — no query text, no source text).

## API

```sh
curl -s http://localhost:8787/health
```

```json
{
  "ok": true,
  "provider": "mock:good",
  "adapters": ["mock"],
  "version": "0.1.0"
}
```

```sh
curl -s http://localhost:8787/api/select \
  -H 'content-type: application/json' \
  -d '{"query":"Why is the sky blue and how do volcanoes work?","strategy":"lexical_floor","topK":10}'
```

Response shape:

```json
{
  "requestId": "…",
  "query": "…",
  "results": [
    {
      "prompt": "Why is the sky blue",
      "status": "selected",
      "selection": {
        "id": "sky_s_5",
        "text": "…",
        "start": 453,
        "end": 557,
        "sourceId": "sky",
        "sourceUrl": "https://…",
        "sourceTitle": "Why the sky is blue",
        "citation": 1
      },
      "candidates": 4,
      "strategy": "lexical_floor"
    }
  ],
  "sources": [],
  "meta": {
    "provider": "mock:good",
    "decomposedBy": "llm",
    "strategy": "lexical_floor",
    "topK": 10,
    "candidates": 31,
    "selected": 2,
    "rejected": 0,
    "durationMs": 12,
    "adapters": [{ "name": "exa", "ok": true, "sources": 8, "failed": 0 }],
    "links": [{ "url": "https://x.com/post", "status": "disabled" }],
    "persisted": true,
    "degraded": { "stage": "decompose", "reason": "ProviderError" }
  }
}
```

`adapters`, `links`, `persisted`, and `degraded` in `meta` are optional and appear only when relevant: `adapters` and `links` whenever that layer ran, `persisted` only for runs that attempted a database save, `degraded` only when a stage fell back. `links[].status` is `ok | disabled | skipped | unreadable | timeout | too_large | bad_content_type`; an unreadable link contributes zero candidates and the answer covers the surrounding web.

`start` and `end` index the normalized source text. A rejected result replaces `selection` with `rejection: { gate, message }`. Pass an optional `threadId` to persist the run and let the app reload it; if persistence fails, the run still answers HTTP 200 with `meta.persisted: false` and the computed selection is not discarded. Re-POSTing a `requestId` with the same fingerprint (`query`, normalized `strategy`, normalized `topK`) replays the stored run; a mismatched fingerprint returns HTTP 409 `idempotency_conflict` — identical in the inflight and stored-run paths (`threadId` is not part of the fingerprint; the stored response cannot recover it).

Thread endpoints:

| Method   | Path                               | Effect                          |
| -------- | ---------------------------------- | ------------------------------- |
| `GET`    | `/api/threads`                     | List threads, newest first      |
| `POST`   | `/api/threads`                     | Create a thread by id           |
| `GET`    | `/api/threads/:id`                 | Read one thread                 |
| `PATCH`  | `/api/threads/:id`                 | Rename, recolor, or archive     |
| `DELETE` | `/api/threads/:id`                 | Delete the thread and its rows  |
| `GET`    | `/api/threads/:id/messages`        | Load the message repository     |
| `POST`   | `/api/threads/:id/messages`        | Upsert one message              |
| `DELETE` | `/api/threads/:id/messages/:msgId` | Delete one message              |
| `GET`    | `/api/threads/:id/runs`            | Stored selections for a thread  |
| `GET`    | `/api/runs/:requestId`             | One stored run with its sources |

## Configuration

Copy `.env.example` to `.env`.

| Variable              | Default            | Purpose                                     |
| --------------------- | ------------------ | ------------------------------------------- |
| `PORT`                | `8787`             | API port                                    |
| `CORS_ORIGIN`         | `*`                | Allowed origins, comma separated            |
| `SOURCE_ADAPTERS`     | `mock`             | `mock`, `paste`, `exa`, `tavily`            |
| `CORPUS_DIR`          | bundled corpus     | Mock and paste corpus directory             |
| `PASTE_DIR`           | unset              | Corpus directory for the paste adapter      |
| `REJECTION_LOG_PATH`  | `rejections.jsonl` | JSONL rejection log                         |
| `LLM_PROVIDER`        | `auto`             | `auto`, `mock`, `groq`, `nvidia`, `openai`  |
| `LLM_BASE_URL`        | provider preset    | OpenAI-compatible base URL                  |
| `LLM_API_KEY`         | unset              | Generic key; `auto` prefers it              |
| `LLM_MODEL`           | provider preset    | Model name                                  |
| `GROQ_API_KEY`        | unset              | Groq key used by `auto` after `LLM_API_KEY` |
| `NVIDIA_NIM_API_KEY`  | unset              | NVIDIA NIM key used by `auto` last          |
| `LLM_JSON_MODE`       | `true`             | Request `response_format: json_object`      |
| `LLM_TIMEOUT_MS`      | `45000`            | Provider timeout                            |
| `MOCK_LLM_MODE`       | `good`             | `good`, `prose`, `out_of_set`, `ungrounded` |
| `EXA_API_KEY`         | unset              | Required when Exa is enabled                |
| `EXA_RESULTS`         | `5`                | Exa results per prompt                      |
| `TAVILY_API_KEY`      | unset              | Required when Tavily is enabled             |
| `TAVILY_RESULTS`      | `5`                | Tavily results per prompt                   |
| `EXPO_PUBLIC_API_URL` | platform default   | App API base URL                            |
| `TURSO_DATABASE_URL`  | unset              | `libsql://` URL; unset uses the local file  |
| `TURSO_AUTH_TOKEN`    | unset              | Turso database token                        |
| `DB_FILE`             | `data/…​.db`       | Local libSQL file when Turso is unset       |
| `LINK_FETCH_ENABLED`  | `false`            | Fetch URLs in the query; guarded, no auth   |
| `LINK_TIMEOUT_MS`     | `8000`             | Link fetch timeout                          |
| `LINK_MAX_BYTES`      | `32768`            | Link body cap                               |

Corpus files use frontmatter:

```txt
---
url: https://example.com/source
title: Source title
---
Sentence one. Sentence two.
```

## Benchmark

```sh
pnpm benchmark
```

The benchmark runs five queries through four mock modes and four strategies. The good-mode winner is the zero-rejection strategy with the smallest candidate set.

Current result:

```text
Good-mode winner: lexical_floor (31 candidates, 10 selected, 0 rejected).
```

## Design

The interface is monochrome: black, white, one muted grey, and hairlines. Source text is monospace. Controls are 24px; rows use an 8px rhythm. There are no chat bubbles, avatars, gradients, or animations. Labels are nouns or values. Results read as a document, not a conversation.

## Limits

- Threads, messages, and runs persist in Turso (or the local file); citations reopen by run id after reload.
- The API has no authentication or rate limiting.
- The mock provider is deterministic and lexical. Real selection quality depends on the configured model.
- Every prompt searches every adapter; there is no cross-request cache.
- The web build is a single-page export and needs SPA fallback on the host.
- Native builds require an iOS or Android simulator or device.

## Tests

```sh
pnpm test
pnpm typecheck
pnpm lint
pnpm format:check
```

The suite covers decomposition (including fallback degradation), strategies, gates (including `G5_RUNTIME`), per-adapter fault isolation, per-prompt failure isolation, idempotent replay for inflight and stored runs, persist-failure semantics, link detection/fetching with SSRF guards, rejection logging, request validation, and exact source offsets.
