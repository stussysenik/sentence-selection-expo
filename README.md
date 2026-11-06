# Sentence Selection

A deterministic multi-source retrieval engine. A query is decomposed into independent research prompts. Each prompt retrieves candidate sentences, an LLM selects exactly one sentence ID, and gates reject invalid output. The app renders selected sentences with exact source offsets and citations.

The model never writes prose. It only returns `{"selected":"<id>"}`.

## Stack

- Bun workspaces, TypeScript 5.9, zod
- Hono API, OpenAI-compatible chat completions
- Expo SDK 54, Expo Router, React 19, React Native 0.81
- assistant-ui web and native runtimes
- Vitest, ESLint, Prettier

## Quick start

Requires Bun 1.3.12.

```sh
bun install
bun run dev
```

The API listens on `http://localhost:8787`. Without an LLM key it uses a deterministic mock provider and the bundled corpus, so the full flow works offline.

Start the web app in a second terminal:

```sh
bun run dev:web
```

Or start the native app and press `i` for iOS or `a` for Android:

```sh
bun run dev:app
```

The native app derives the API host from Expo's `hostUri`. Set `EXPO_PUBLIC_API_URL` to override it. Expo inlines `EXPO_PUBLIC_*` variables at build time.

For a static web build:

```sh
bun run --cwd apps/app export:web
```

The output is `apps/app/dist`. Expo uses `web.output: "single"`, so the host must rewrite unknown paths to `index.html`. The generated asset paths are absolute (`/_expo/...`).

## Commands

| Command                | Effect                               |
| ---------------------- | ------------------------------------ |
| `bun run dev`          | API with watch mode                  |
| `bun run dev:web`      | Expo web dev server                  |
| `bun run dev:app`      | Expo native dev server               |
| `bun run start`        | API without watch mode               |
| `bun run benchmark`    | Strategy matrix over the mock corpus |
| `bun run test`         | Vitest suite                         |
| `bun run typecheck`    | Core, API, and app typechecks        |
| `bun run lint`         | ESLint, zero warnings                |
| `bun run format`       | Prettier write                       |
| `bun run format:check` | Prettier check                       |

## Architecture

```
packages/core   Domain types, contracts, decomposition, indexing,
                ranking, strategies, gates, pipeline, benchmark
apps/api        Hono routes, LLM provider, source adapters,
                corpus loader, rejection log, benchmark CLI
apps/app        Expo web and native UI, assistant-ui adapter,
                API client, retrieval context
```

Request flow:

1. `POST /api/select` validates the request.
2. The query is decomposed into at most five standalone prompts.
3. Each adapter searches for every prompt in parallel.
4. Sources are normalized, deduplicated, and split into offset-preserving sentences.
5. The strategy chooses a candidate set for each prompt.
6. The LLM returns one candidate ID per prompt.
7. Gates validate parse, shape, membership, uniqueness, and grounding.
8. Selected sentences become results; rejected prompts keep a public gate code. Full rejection records go to `rejections.jsonl`.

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
| `G2_MEMBERSHIP`    | Selected ID is not in the candidate set         |
| `G3_UNIQUENESS`    | Candidate IDs are not unique                    |
| `G4_GROUNDING`     | Sentence shares no content term with the prompt |

Rejection records include the query, prompt, strategy, candidate IDs, gate, message, and truncated raw model output. Raw output is logged, never returned by the API.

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
    "durationMs": 12
  }
}
```

`start` and `end` index the normalized source text. A rejected result replaces `selection` with `rejection: { gate, message }`.

## Configuration

Copy `.env.example` to `.env`.

| Variable              | Default            | Purpose                                        |
| --------------------- | ------------------ | ---------------------------------------------- |
| `PORT`                | `8787`             | API port                                       |
| `CORS_ORIGIN`         | `*`                | Allowed origins, comma separated               |
| `SOURCE_ADAPTERS`     | `mock`             | `mock`, `paste`, `exa`, `tavily`               |
| `CORPUS_DIR`          | bundled corpus     | Mock and paste corpus directory                |
| `PASTE_DIR`           | unset              | Corpus directory for the paste adapter         |
| `REJECTION_LOG_PATH`  | `rejections.jsonl` | JSONL rejection log                            |
| `LLM_BASE_URL`        | OpenAI             | OpenAI-compatible base URL                     |
| `LLM_API_KEY`         | unset              | Enables the real provider; unset uses the mock |
| `LLM_MODEL`           | `gpt-4o-mini`      | Model name                                     |
| `LLM_JSON_MODE`       | `true`             | Request `response_format: json_object`         |
| `LLM_TIMEOUT_MS`      | `45000`            | Provider timeout                               |
| `MOCK_LLM_MODE`       | `good`             | `good`, `prose`, `out_of_set`, `ungrounded`    |
| `EXA_API_KEY`         | unset              | Required when Exa is enabled                   |
| `EXA_RESULTS`         | `5`                | Exa results per prompt                         |
| `TAVILY_API_KEY`      | unset              | Required when Tavily is enabled                |
| `TAVILY_RESULTS`      | `5`                | Tavily results per prompt                      |
| `EXPO_PUBLIC_API_URL` | platform default   | App API base URL                               |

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
bun run benchmark
```

The benchmark runs five queries through four mock modes and four strategies. The good-mode winner is the zero-rejection strategy with the smallest candidate set.

Current result:

```text
Good-mode winner: lexical_floor (31 candidates, 10 selected, 0 rejected).
```

## Design

The interface is monochrome: black, white, one muted grey, and hairlines. Source text is monospace. Controls are 24px; rows use an 8px rhythm. There are no chat bubbles, avatars, gradients, or animations. Labels are nouns or values. Results read as a document, not a conversation.

## Limits

- App results live in memory. A source page opened after reload has no result and shows `Not loaded`.
- The API has no authentication or rate limiting.
- The mock provider is deterministic and lexical. Real selection quality depends on the configured model.
- Every prompt searches every adapter; there is no cross-request cache.
- The web build is a single-page export and needs SPA fallback on the host.
- Native builds require an iOS or Android simulator or device.

## Tests

```sh
bun run test
bun run typecheck
bun run lint
bun run format:check
```

The suite covers decomposition, strategies, gates, rejection logging, provider failures, request validation, and exact source offsets.
