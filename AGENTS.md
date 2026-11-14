# AGENTS.md

> Governance: this file holds project deltas from the global bases (`~/Desktop/opencode-setup/AGENTS.md` for OpenCode, `~/Desktop/claude-md/CLAUDE.md` for Claude Code); this file wins on conflict.

No repo-specific deltas recorded. The previous content of this file was a byte-for-byte copy of the global OpenCode base and was removed to stop drift; anything worth keeping as a project rule gets proposed as a diff to this file by the owner.

## Decision protocol (owner's mode)

- Multi-part asks are a queue, never a batch. Enumerate the full queue once up front, then ask one decision at a time, in order.
- Each decision is a short numbered list of concrete options with my pick marked inline; no multiple-choice forms; each closed by your yes/no.
- Nothing for a decision gets built before its yes. A no shrinks scope; approval never carries to the next decision.
- When you ask to overwrite an AGENTS.md, I propose the full change as a quoted diff and wait for the yes — I never edit first.

## Toolchain

- pnpm 12 installs and CI (`pnpm-lock.yaml`, pinned in `packageManager`); never reintroduce `bun.lock`, ESLint, or Prettier.
- Bun 1.3 is the API runtime only (`dev`/`start`/`benchmark`); pnpm owns everything else.
- Gates: `pnpm typecheck` (turbo, per-package tsc), `pnpm lint` (Biome `--error-on-warnings`), `pnpm test` (vitest, root), `pnpm format` rewrites.
- Biome ignores `*.md`, `docs/mocks`, `apps/api/drizzle`; tooling does not reformat prose or specs.
- Journal is `docs/journal.md`; specs live in `openspec/`. Read both before changing pipeline semantics or the carbon UI rules.
