"""Generate apps/engine/tests/known_answers.json from ground-truth expectations.

Maintainer tool: re-run after dependency bumps, review the printed mismatches,
and sign off on any expectation changes. Never used at runtime.
"""

import json
import os
import subprocess
import sys
from pathlib import Path

# (kind, lhs, rhs, variable, expected) — expected comes from math, not from the engine.
CANDIDATES = [
    # identities — checked
    ("identity", "tan(x)", "sin(x)/cos(x)", None, "checked"),
    ("identity", "x**2 - 1", "(x-1)*(x+1)", None, "checked"),
    ("identity", "x**3 - 8", "(x-2)*(x**2 + 2*x + 4)", None, "checked"),
    ("identity", "sin(x)**2 + cos(x)**2", "1", None, "checked"),
    ("identity", "sec(x)**2 - tan(x)**2", "1", None, "checked"),
    ("identity", "(a+b)**2", "a**2 + 2*a*b + b**2", None, "checked"),
    ("identity", "cosh(x)**2 - sinh(x)**2", "1", None, "checked"),
    ("identity", "x**3 - y**3", "(x-y)*(x**2 + x*y + y**2)", None, "checked"),
    ("identity", "(x+1)**3", "x**3 + 3*x**2 + 3*x + 1", None, "checked"),
    ("identity", "x**2 - 4*x + 4", "(x-2)**2", None, "checked"),
    ("identity", "sin(x + pi/2)", "cos(x)", None, "checked"),
    ("identity", "cos(2*x)", "cos(x)**2 - sin(x)**2", None, "checked"),
    ("identity", "1/x - 1/(x+1)", "1/(x*(x+1))", None, "checked"),
    ("identity", "(x**2 - 1)/(x - 1)", "x + 1", None, "checked"),
    ("identity", "sec(x)", "1/cos(x)", None, "checked"),
    ("identity", "csc(x)", "1/sin(x)", None, "checked"),
    ("identity", "x**3 + 1", "(x+1)*(x**2 - x + 1)", None, "checked"),
    ("identity", "x**4", "(x**2)**2", None, "checked"),
    ("identity", "(a-b)*(a+b)", "a**2 - b**2", None, "checked"),
    ("identity", "(x+y)**2", "x**2 + 2*x*y + y**2", None, "checked"),
    ("identity", "x + x", "2*x", None, "checked"),
    ("identity", "12/6", "2", None, "checked"),
    ("identity", "x/(x+1) + 1/(x+1)", "1", None, "checked"),
    ("identity", "log(x*y)", "log(x) + log(y)", None, "checked"),
    ("identity", "sqrt(x**2)", "Abs(x)", None, "checked"),
    # identities — failed (expected rejections)
    ("identity", "x**2", "2*x", None, "failed"),
    ("identity", "sin(x)**2 - cos(x)**2", "1", None, "failed"),
    ("identity", "x**3", "x**2", None, "failed"),
    ("identity", "asin(sin(x))", "x", None, "failed"),
    ("identity", "tan(x)**2", "tan(x**2)", None, "failed"),
    ("identity", "log(x**2)", "2*log(x)", None, "failed"),
    ("identity", "(x+1)**2", "x**2 + x + 1", None, "failed"),
    ("identity", "x**4", "x**2", None, "failed"),
    ("identity", "x**2 + y**2", "(x + y)**2", None, "failed"),
    # units — checked (same dimensionality)
    ("units", "5 N", "5 kg*m/s**2", None, "checked"),
    ("units", "60 mph", "26.8 m/s", None, "checked"),
    ("units", "9.8 m/s**2", "9.8 N/kg", None, "checked"),
    ("units", "1 L", "1000 mL", None, "checked"),
    ("units", "4184 J", "1 kcal", None, "checked"),
    ("units", "60 mph", "96.6 km/h", None, "checked"),
    # units — failed (dimension mismatch)
    ("units", "5 N", "5 J", None, "failed"),
    ("units", "3 kg", "3 m/s", None, "failed"),
    ("units", "60 mph", "100 m", None, "failed"),
    ("units", "9 N", "3 W", None, "failed"),
    # units — unchecked (unparseable)
    ("units", "zorp", "5 m", None, "unchecked"),
]

# (op, expression, variable, expected response status, expected final-step status)
# Ground truth from math, not from the engine; final step is the engine's verdict step.
COMPUTE_CANDIDATES = [
    # solve — substitution-back-checked by the worker
    ("compute_solve", "x**2 - 4*x + 3 = 0", "x", "ok", "checked"),
    ("compute_solve", "x**2 - 4 = 0", "x", "ok", "checked"),
    ("compute_solve", "2*x - 6 = 0", "x", "ok", "checked"),
    ("compute_solve", "x**2 + 1 = 0", "x", "ok", "checked"),
    ("compute_solve", "3*x = 9", "x", "ok", "checked"),
    # diff — deterministic
    ("compute_diff", "x**3", "x", "ok", "checked"),
    ("compute_diff", "sin(x)", "x", "ok", "checked"),
    ("compute_diff", "exp(x)", "x", "ok", "checked"),
    ("compute_diff", "log(x)", "x", "ok", "checked"),
    ("compute_diff", "x**2 * cos(x)", "x", "ok", "checked"),
    ("compute_diff", "sqrt(x)", "x", "ok", "checked"),
    ("compute_diff", "1/x", "x", "ok", "checked"),
    # integrate — worker differentiates the antiderivative back
    ("compute_integrate", "x**3", "x", "ok", "checked"),
    ("compute_integrate", "sin(x)", "x", "ok", "checked"),
    ("compute_integrate", "cos(x)", "x", "ok", "checked"),
    ("compute_integrate", "exp(x)", "x", "ok", "checked"),
    ("compute_integrate", "1/x", "x", "ok", "checked"),
    ("compute_integrate", "sqrt(x)", "x", "ok", "checked"),
    ("compute_integrate", "cos(2*x)", "x", "ok", "checked"),
]

_ROOT = Path(__file__).resolve().parents[1]
_WORKER = _ROOT / "src" / "engine" / "worker.py"


_WORKER_ENV = {**os.environ, "PYTHONPATH": str(Path(__file__).resolve().parents[1] / "src")}


def run_item(kind: str, lhs: str, rhs: str, variable: str | None) -> dict:
    job = {"op": kind, "lhs": lhs, "rhs": rhs}
    if variable:
        job["variable"] = variable
    out = subprocess.run(
        [sys.executable, str(_WORKER)],
        input=json.dumps(job),
        capture_output=True,
        text=True,
        timeout=15,
        cwd=str(_ROOT),
        env=_WORKER_ENV,
    )
    return json.loads(out.stdout)


def run_compute_item(op: str, expression: str, variable: str) -> dict:
    job = {"op": op, "expression": expression, "variable": variable}
    out = subprocess.run(
        [sys.executable, str(_WORKER)],
        input=json.dumps(job),
        capture_output=True,
        text=True,
        timeout=15,
        cwd=str(_ROOT),
        env=_WORKER_ENV,
    )
    return json.loads(out.stdout)


def main() -> None:
    items = []
    mismatches = 0
    for kind, lhs, rhs, variable, expected in CANDIDATES:
        res = run_item(kind, lhs, rhs, variable)
        actual = res.get("status", "unchecked")
        match = actual == expected
        if not match:
            mismatches += 1
            print(f"MISMATCH [{kind}] {lhs!r} = {rhs!r}: expected {expected}, got {actual} (tier={res.get('tier')}, detail={res.get('detail')})")
        else:
            print(f"ok       [{kind}] {lhs} = {rhs}")
        items.append({
            "id": f"{kind}-{len(items) + 1:03d}",
            "kind": kind,
            "lhs": lhs,
            "rhs": rhs,
            "variable": variable,
            "expected": expected,
        })
    for op, expression, variable, expected, expected_final in COMPUTE_CANDIDATES:
        res = run_compute_item(op, expression, variable)
        status = res.get("status", "unchecked")
        steps = res.get("steps") or []
        final = steps[-1]["status"] if steps else None
        match = status == expected and final == expected_final
        if not match:
            mismatches += 1
            print(f"MISMATCH [{op}] {expression!r}: expected {expected}/{expected_final}, got {status}/{final} (detail={res.get('detail')})")
        else:
            print(f"ok       [{op}] {expression}")
        items.append({
            "id": f"{op}-{len(items) + 1:03d}",
            "kind": op,
            "expression": expression,
            "variable": variable,
            "expected": expected,
            "final_step": expected_final,
        })
    from engine.__init__ import CODATA_VERSION, ENGINE_VERSION

    bank = {
        "engine_version": ENGINE_VERSION,
        "sympy_version": _sympy_version(),
        "codata_version": CODATA_VERSION,
        "items": items,
    }
    out = _ROOT / "tests" / "known_answers.json"
    out.write_text(json.dumps(bank, indent=2) + "\n")
    print(f"\nwrote {out} — {len(items)} items, {mismatches} mismatches")
    sys.exit(1 if mismatches else 0)


def _sympy_version() -> str:
    import sympy

    return sympy.__version__


if __name__ == "__main__":
    sys.path.insert(0, str(_ROOT / "src"))
    main()
