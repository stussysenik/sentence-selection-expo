"""Engine test suite: known-answer bank replay, sandbox corpus, worker hardening,
and a live-server auth/roundtrip test (stdlib only).
"""

import json
import os
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import pytest

_ROOT = Path(__file__).resolve().parents[1]
_SRC = _ROOT / "src"
_WORKER = _SRC / "engine" / "worker.py"
_BANK = _ROOT / "tests" / "known_answers.json"

sys.path.insert(0, str(_SRC))

from engine.sandbox import UnsafeExpression, validate_expression  # noqa: E402


def run_worker(job: dict, timeout: int = 10) -> dict:
    out = subprocess.run(
        [sys.executable, str(_WORKER)],
        input=json.dumps(job),
        capture_output=True,
        text=True,
        timeout=timeout,
        cwd=str(_ROOT),
        env={**os.environ, "PYTHONPATH": str(_SRC) + os.pathsep + os.environ.get("PYTHONPATH", "")},
    )
    assert out.returncode == 0, out.stderr
    return json.loads(out.stdout)


def test_known_answers_bank_passes():
    bank = json.loads(_BANK.read_text())
    assert bank["engine_version"], "bank must record engine version"
    items = bank["items"]
    assert len(items) >= 55, "bank floor of 55 items (45 original + 19 compute)"
    for item in items:
        if "expression" in item:
            job = {"op": item["kind"], "expression": item["expression"], "variable": item["variable"]}
            res = run_worker(job)
            assert res["status"] == item["expected"], (
                f"{item['id']}: {item['kind']} {item['expression']!r} — expected {item['expected']}, got {res}"
            )
            steps = res.get("steps") or []
            assert steps, f"{item['id']}: compute response must carry steps"
            assert steps[-1]["status"] == item["final_step"], (
                f"{item['id']}: final step expected {item['final_step']}, got {steps[-1]}"
            )
            if item["final_step"] in ("checked", "failed", "unchecked"):
                assert steps[-1].get("detail"), f"{item['id']}: final step must carry a short detail"
            continue
        job = {"op": item["kind"], "lhs": item["lhs"], "rhs": item["rhs"]}
        res = run_worker(job)
        assert res["status"] == item["expected"], (
            f"{item['id']}: {item['lhs']} = {item['rhs']} — expected {item['expected']}, got {res}"
        )


def test_sandbox_rejects_escape_hatches():
    payloads = [
        "__import__('os')",
        "import os",
        "open('/etc/passwd')",
        "x.__class__",
        "().__mro__",
        "eval('1+1')",
        "exec('pass')",
        "(x)(y)",
        "lambda: 1",
        "x if y else 2",
        "os.system('id')",
        "a ; b",
        "[i for i in range(10)]",
    ]
    for src in payloads:
        with pytest.raises(UnsafeExpression, match=r".*"):
            validate_expression(src)


def test_sandbox_accepts_safe_math():
    for src in ["x**2 - 1", "(a+b)**2", "sin(x)**2 + cos(x)**2", "solve(x**2 - 4, x)", "Abs(x) + 1/2"]:
        assert validate_expression(src) == src


def test_worker_never_checks_unsafe_payload():
    res = run_worker({"op": "identity", "lhs": "__import__('os')", "rhs": "1"})
    assert res["status"] == "unchecked"


def test_worker_compute_diff_solution_latex():
    res = run_worker({"op": "compute_diff", "expression": "x**3", "variable": "x"})
    assert res["status"] == "ok"
    assert "3" in res["solution_latex"]
    assert res["steps"][-1]["status"] == "checked"


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _http(url: str, method: str = "GET", data: dict | None = None, headers: dict | None = None):
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(
        url,
        data=body,
        method=method,
        headers={"content-type": "application/json", **(headers or {})},
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as res:
            return res.status, json.loads(res.read().decode())
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode() or "{}")


def test_serve_health_auth_and_verify_roundtrip():
    port = _free_port()
    env = {
        **os.environ,
        "PYTHONPATH": str(_SRC),
        "ENGINE_TOKEN": "test-secret",
    }
    server = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "engine.serve:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=str(_ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    base = f"http://127.0.0.1:{port}"
    try:
        deadline = time.time() + 20
        while True:
            try:
                status, body = _http(f"{base}/health")
            except (urllib.error.URLError, ConnectionError, OSError):
                if time.time() > deadline:
                    raise
                time.sleep(0.25)
                continue
            break
        assert status == 200
        assert body["ok"] is True
        assert set(body["versions"]) >= {"engine", "sympy", "pint", "codata"}

        status, _ = _http(
            f"{base}/api/engine",
            method="POST",
            data={"task": "verify", "claims": [{"id": "c1", "kind": "identity", "lhs": "tan(x)", "rhs": "sin(x)/cos(x)"}]},
            headers={"authorization": "Bearer wrong-secret"},
        )
        assert status == 401

        status, body = _http(
            f"{base}/api/engine",
            method="POST",
            data={"task": "verify", "claims": [
                {"id": "ok-1", "kind": "identity", "lhs": "tan(x)", "rhs": "sin(x)/cos(x)"},
                {"id": "bad-1", "kind": "identity", "lhs": "x**2", "rhs": "2*x"},
            ]},
            headers={"authorization": "Bearer test-secret"},
        )
        assert status == 200
        results = {r["id"]: r for r in body["results"]}
        assert results["ok-1"]["status"] == "checked"
        assert results["bad-1"]["status"] == "failed"

        status, body = _http(
            f"{base}/api/engine",
            method="POST",
            data={"task": "compute", "kind": "diff", "expression": "x**3", "variable": "x"},
            headers={"authorization": "Bearer test-secret"},
        )
        assert status == 200
        assert body["results"][0]["status"] == "ok"
        assert body["results"][0]["steps"][-1]["status"] == "checked"
    finally:
        server.terminate()
        server.wait(timeout=10)
