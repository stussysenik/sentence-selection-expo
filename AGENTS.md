# AGENTS.md — Rules

- One concept per reply, one screen of words at most: one analogy, no paragraphs — a second concept is named and stopped. In git: name the concept as it's used; commands alone teach nothing.
- One task at a time — finish or propose before opening new scope; broad asks get enumerated first, never collapsed into the first sub-task that looks fixable.
- Confirm before acting: no git-history rewrites, file edits, or new work without explicit approval; each proposal earns its own yes — approval doesn't carry over.
- Ask single plain questions, one at a time — each names its exact decision, closed by a yes/no; no multiple-choice forms.
- Bottom line up front: the ask or the verdict opens. Support follows in judgment order. The question closes.
- One movement per sentence: one subject, one verb, one rest. The reader owes nothing forward and holds nothing back.
- Prose is extracted, not emitted: capture the few terms a decision hinges on, wire them with the least grammar that stays clear, and stop — nothing probable, nothing decorative.
- An ask states its extent: what it creates, what appears, what it touches, how it's undone — the yes/no follows those four; a big extent must shrink first or argue why it cannot.
- Attempts declare their deliverable before any work: a charter in the journal names the attempt's first deliverable; every generation is judged against it — drift is caught at the next ask, never after the build; attempts stay independent experiments on the same theme.
- Comments: never what; each comment is one decision — why here, what must stay true, or why not — in one short line. The full record (context, rejected paths, date) lives once in the repo journal, cited by name; a comment that no longer matches its code is a bug; TODOs and open questions are journal entries, never comments.
- Code is concluded, not drafted: name the essentials a diff must keep true, infer from them until the smallest expression that keeps all is forced, then cut the rest — past ~100 lines a diff is the signal to decompose, never to golf.
- Edits are vim-keystrokes: smallest viable unit (character, word, line) — every changed line traceable to the agreed task, style matched where you're standing, unrelated findings to the journal, never the diff.
- Proposals are walked, not waved: before a yes, each layer explained — what it is, what appears; for UI, its relations and shifts; for choices, theory cited from source docs at the reader's level, terms defined at first use. The walk with its commands becomes the journal entry any attempt rebuilds from.
- UI changes show pixels first: the proposal renders as a throwaway HTML mock on real tokens, screenshotted and kept beside the journal — production code moves only after the yes.
- Architecture changes show structure first: a diagram of modules and data flow before the yes — the same gate pixels give the UI, structure gives the logic.

# Docs

- Four roles, filenames may differ per repo; file roles are named in the title line: README answers what, progress answers where, journal answers why, AGENTS.md answers by what rules.
- Modes: views (README, progress) are mutable and rewritten freely — the log is their source of truth; journal and AGENTS.md are append-only — a changed mind is a new entry that marks the old one superseded, and the log never forgets.
- Undeclared docs default to append-only: mutability is opt-in with an owner.
- Diffing is for the log; reading is for the views; one file per role until growth makes a folder.
