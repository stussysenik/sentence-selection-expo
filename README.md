# Sentence Selection

Sentence IDs are the only text the model is allowed to write.

**Reviewed 2026-11-27** · 2026-11-06 → 2026-11-23 · 87 commits

- **What it is** — pnpm/Turbo monorepo: Hono API on Bun, Expo and Next.js surfaces, Tamagui shared UI.
- **Focus** — Retrieval that decomposes a query into prompts and returns offset-annotated sentences, never generated prose.
- **Learning outcome** — Trace a claim to its source span and replay the decision that selected it.
- **Innovation** — A five-gate chain (parse, shape, uniqueness, membership, grounding) rejects malformed model output before any sentence reaches the UI.
- **Build** — 17-day build, 87 commits

## Screenshots / evidence

![Next.js workbench at :3000](docs/mocks/2026-11-30-dev-surfaces/next-web.png)

![Expo app at :8082](docs/mocks/2026-11-30-dev-surfaces/expo-web.png)

![Upload surface with real files](docs/mocks/2026-11-25-real-upload/shot.png)
Captured mock of the magic-upload flow against the real API.

## Run

`pnpm dev` starts every local surface; `dev:<surface>` starts one only. Ctrl-C stops the whole tree.

```sh
pnpm install
pnpm dev
```

| Command | Surface | Port |
| --- | --- | --- |
| `pnpm dev` | API + Next + Expo Metro | 8787, 3000, 8082 |
| `pnpm dev:api` | API | 8787 |
| `pnpm dev:web` | Next | 3000 |
| `pnpm dev:app` | Expo Metro | 8082 |
| `pnpm dev:expo-web` | Expo web | — |
| `pnpm verify` | Typecheck, lint, test, builds | — |

## Details

- `LLM_PROVIDER=auto` picks Groq, NVIDIA NIM, Gemini or OpenAI keys; no key selects a deterministic mock.
- `POST /api/ingest` turns PDF, HTML, audio and code into pointer-bearing units tenanted in libSQL or Turso.
- A stdio MCP server exposes `ingest_source`, `select_sentences`, `verify_answer`, `replay_decision` and `search_web`.
