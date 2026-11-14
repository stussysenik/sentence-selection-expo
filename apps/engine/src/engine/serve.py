"""HTTP front for the isolated worker.

- GET  /health       → ok + versions (no auth; leaks nothing but versions)
- POST /api/engine   → bearer ENGINE_TOKEN; task = verify | compute

Auth is the ONLY gate; the payload whitelist lives in the worker (defense in
depth). Failed auth is 401; missing ENGINE_TOKEN on the server fails closed
with 503. Every request is logged by id + wall time, never payload math.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
import uuid
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field

from engine.__init__ import CODATA_VERSION, ENGINE_VERSION

_ROOT = Path(__file__).resolve().parents[2]
_WORKER = _ROOT / "src" / "engine" / "worker.py"
_WALL_TIMEOUT = 10  # seconds; rlimits inside the worker cap CPU at 2s


def _versions() -> dict:
    import pint
    import sympy

    return {
        "engine": ENGINE_VERSION,
        "sympy": sympy.__version__,
        "pint": pint.__version__,
        "codata": CODATA_VERSION,
    }


class Claim(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    kind: str = Field(pattern="^(identity|units)$")
    lhs: str = Field(min_length=1, max_length=500)
    rhs: str = Field(min_length=1, max_length=500)


class VerifyRequest(BaseModel):
    task: str = Field(pattern="^verify$")
    claims: list[Claim] = Field(min_length=1, max_length=20)


class ComputeRequest(BaseModel):
    task: str = Field(pattern="^compute$")
    kind: str = Field(pattern="^(solve|diff|integrate)$")
    expression: str = Field(min_length=1, max_length=500)
    variable: str = Field(default="x", pattern="^[a-zA-Z][a-zA-Z0-9_]{0,7}$")


class HealthResponse(BaseModel):
    ok: bool
    versions: dict


def _expected_token() -> str:
    token = os.environ.get("ENGINE_TOKEN", "").strip()
    if not token:
        # fail closed — no anonymous engine, not even on localhost
        raise HTTPException(status_code=503, detail="engine unconfigured: ENGINE_TOKEN not set")
    return token


def _require_token(authorization: str | None = Header(default=None)) -> None:
    token = _expected_token()
    prefix = "Bearer "
    got = authorization[len(prefix):] if authorization and authorization.startswith(prefix) else None
    if got is None or got != token:
        raise HTTPException(status_code=401, detail="unauthorized")


def _run_worker(job: dict, tier: str) -> dict:
    """Normalize every worker outcome to {status, tier, detail} — errors become unchecked."""
    try:
        out = subprocess.run(
            [sys.executable, str(_WORKER)],
            input=json.dumps(job),
            capture_output=True,
            text=True,
            timeout=_WALL_TIMEOUT,
            cwd=str(_ROOT),
            env={
                **os.environ,
                "PYTHONPATH": str(_ROOT / "src") + os.pathsep + os.environ.get("PYTHONPATH", ""),
            },
        )
    except subprocess.TimeoutExpired:
        return {"status": "unchecked", "tier": tier, "detail": "engine timeout"}
    if out.returncode != 0:
        return {"status": "unchecked", "tier": tier, "detail": f"worker exited {out.returncode}"}
    try:
        result = json.loads(out.stdout)
    except json.JSONDecodeError:
        return {"status": "unchecked", "tier": tier, "detail": "worker emitted non-JSON"}
    if "status" in result:
        return result
    return {"status": "unchecked", "tier": tier, "detail": result.get("error", "worker error")}


app = FastAPI(title="sentence-selection-engine", docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(ok=True, versions=_versions())


@app.post("/api/engine")
def engine_endpoint(request: Request, body: VerifyRequest | ComputeRequest, _: None = Depends(_require_token)):
    request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
    started = time.monotonic()

    if isinstance(body, VerifyRequest):
        results = [
            {"id": claim.id, **_run_worker({"op": claim.kind, "lhs": claim.lhs, "rhs": claim.rhs}, claim.kind)}
            for claim in body.claims
        ]
    else:
        results = [_run_worker({
            "op": f"compute_{body.kind}",
            "expression": body.expression,
            "variable": body.variable,
        }, body.kind)]
        # compute results carry steps[]; transport errors were already mapped to unchecked

    wall_ms = int((time.monotonic() - started) * 1000)
    # id + timing only — payload math is never logged
    print(json.dumps({"request_id": request_id, "wall_ms": wall_ms, "kind": body.task}))
    return {"ok": True, "request_id": request_id, "versions": _versions(), "results": results}
