# apps/engine

Private verified-computation sidecar for the `math-engine` OpenSpec change. Computes and checks math claims (identity, units, differentiation, integration, solve) for the answer-surface pipeline. Never rewrites selected text; output lands only in `derived[]`.

## Run

```bash
export ENGINE_TOKEN=$(openssl rand -hex 16)   # required — server fails closed (503) without it
uv sync
PYTHONPATH=src uv run uvicorn engine.serve:app --host 127.0.0.1 --port 8100
```

`GET /health` → versions. `POST /api/engine` → `Authorization: Bearer $ENGINE_TOKEN`; `task: verify` (claims: identity/units) or `task: compute` (kind: solve/diff/integrate).

## Rules

- Every expression string passes `engine.sandbox.validate_expression` before eval; the worker re-validates. No imports, no attribute access, no non-whitelisted calls.
- rlimits: 2s CPU, 512MB AS, 64 fds. Dev is best-effort; prod enforcement is the Docker image + orchestrator.
- Known-answer bank `tests/known_answers.json` (45 items ≥40 floor) is the CI gate — replay with `PYTHONPATH=src uv run pytest tests/test_engine.py::test_known_answers_bank_passes`.
- Maintainer: regenerate the bank with `PYTHONPATH=src uv run python tests/gen_bank.py`; review every mismatch by hand before committing a bump.
- Co-mutation with `docs/math-engine.md` (normative license register) — no new dependencies without a register entry.
