## 2026-11-27 — portfolio README

- Rewrote `README.md` as a portfolio showcase; working run commands preserved from the prior file.
- Evidence: `docs/mocks/2026-11-25-real-upload/shot.png` is a committed capture; stack and commands cross-checked against `package.json`, `pnpm-workspace.yaml` and `git log --oneline -12`.

2026-11-27 — desktop sync: local work pushed to remote; tip verified against remote ref

## 2026-11-30 — local DB boot on a fresh clone

- `pnpm dev` died with libsql `ConnectionFailed … : 14`: `data/` is gitignored and absent, but `createClient()` opens the file before `migrateDb()` created the directory.
- Moved the mkdir into `createDb()` as `mkdirSync(dirname(file), { recursive: true })` so the parent exists before the synchronous open; `migrateDb()` no longer creates it.
- Red/green repro: `apps/api/src/db/client.test.ts` failed with the same code 14 before the fix, passed after. Full suite 305/305, Biome clean, `tsc --noEmit` clean in all five packages.
- Real boot proof: `pnpm dev` with `data/` absent printed `"msg":"listening","port":8787,"storage":"local"` and created `data/sentence-selection.db`.
- Turbo wrappers (`pnpm typecheck`/`lint`/`test`) fail in this environment with `Exec format error (os error 8)` on child spawn; underlying commands pass directly. Pre-existing, unrelated to this fix.

## 2026-11-30 — dev command contract (§22)

- Owner flagged that `dev` was API-only; decision 1 approved: `pnpm dev` now fans out API (8787) + Next (3000) + Expo Metro (8082) from one runner at `scripts/dev.ts`.
- `dev:api`, `dev:web`, `dev:app` start exactly one surface through the same runner; `dev:expo-web` unchanged. `scripts/dev-app.sh` delegates to the runner instead of backgrounding an API that survived Ctrl-C.
- Ctrl-C/SIGTERM/SIGHUP forward to each detached process group, then force-kill after 1s. Smoke proof: all three listeners and 200 responses during `pnpm dev`; `ss -ltnp` shows no listener on any of the three ports after exit. Each single-surface command proved the same one-port-at-a-time behavior.
- Root cause of the earlier `ENOEXEC` under `pnpm dev`: pnpm prepends `.tools/@pnpm+exe/12.18.0/bin` to PATH, where `pnpm` is a shebang-less fallback script that `posix_spawn` rejects (shells tolerate it). pnpm surfaces therefore spawn via `sh -c`. Same file explains turbo's `Exec format error` on this machine.
- README run table `README.md:20` lists the new command set. Gates: Biome clean on 220 files, `tsc --noEmit` clean in five packages, 305/305 tests pass.

## 2026-11-30 — pnpm native binary installed (global)

- Supersedes the turbo failure note above: the cause was pnpm 12.18.0's skipped `install.js`, not a repo fault. Owner approved fixing the global install.
- Ran `node /home/senik/.local/share/pnpm/.tools/@pnpm+exe/12.18.0/node_modules/@pnpm/exe/install.js`; it hard-linked the already-present 60MB `@pnpm/exe.linux-x64/pnpm` over the four shebang-less placeholders. No download, version unchanged.
- Proof: `file …/@pnpm/exe/pnpm` now reports ELF x86-64; `pnpm --version` prints `12.18.0` with zero `running through Node.js` warning lines.
- Turbo gates now pass: `pnpm typecheck` 5/5 packages, `pnpm lint` 220 files, `pnpm test` 305/305, full `pnpm verify` exit 0 including `css:check`, `build:web` and `export:web:check`.

## 2026-11-30 — dev surface annotations

- Owner asked for crystal-clear marks that distinguish Next.js web from Expo web and name the source files. `scripts/dev.ts` now prints a per-surface block before spawning: `[api]` Hono API, `[next-web]` Next.js workbench, `[expo-app]` Expo app (native + web), each with `source`, `url`, `port` and the exact `run` command.
- Marks are banners only; child stdout/stderr stays on its own TTY. Owner picked the banner option over line prefixing to avoid changing Next/Expo TTY behavior.
- Proof: `pnpm dev` log lines 2-15 list all three marks and source paths, then `dev: stopping api, next-web, expo-app (SIGINT)` on Ctrl-C. `pnpm dev:web` log lines 2-7 show the single `[next-web]` block and its stop line. `ss -ltnp` showed no listener on 8787/3000/8082 after both runs.

## 2026-11-30 — Live screenshots for README

- Owner approved decision 2, option 1: capture the live surfaces, not reuse old mocks.
- Captures: `docs/mocks/2026-11-30-dev-surfaces/next-web.png` (Next.js workbench, 1440x900, 20687 bytes) and `docs/mocks/2026-11-30-dev-surfaces/expo-web.png` (Expo web, 430x932, 15602 bytes), both via dev-browser against the `pnpm dev` surfaces on :3000 and :8082.
- Verification: dev-browser navigated to `http://127.0.0.1:3000/` (title `Sentence selection`) and `http://127.0.0.1:8082/` (title `Sentence Selection`); screenshots written under the new dated mock folder; `file` confirmed PNG dimensions.
- README `README.md` now links both live shots plus the existing magic-upload mock.
- State: done; awaiting final gate run and commit.
