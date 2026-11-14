"""Isolated worker: reads one JSON job from stdin, writes one JSON result to stdout.

Runs with rlimits applied to itself before any evaluation. The parent (serve)
applies a wall-clock timeout; this process applies the CPU/address-space budget.
Every string routed to eval is re-validated here against the AST whitelist so the
worker never trusts its caller.
"""

import json
import sys
from itertools import product


def _apply_rlimits() -> None:
    try:
        import resource

        resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
        resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))
    except Exception:
        pass  # rlimits are best-effort off Linux (macOS dev); Docker enforces prod


_SAMPLE_POINTS = (
    0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5,
    "1/2", "-1/2", "1/3", "-1/3", "1/4", "-1/4", "2/3", "-2/3", "3/2",
)
_MULTI_GRID = ("1/2", 1, 2, 3)
_MULTI_MAX = 8
_TOL = 1e-9


def _assignments(free_symbols):
    """Locked value tuples covering EVERY free symbol (no unbound witness is ever reported)."""
    from sympy import Rational

    syms = sorted(free_symbols, key=str)
    if len(syms) == 1:
        return [((syms[0], Rational(p)),) for p in _SAMPLE_POINTS]
    grid = [Rational(p) for p in _MULTI_GRID]
    out = []
    for combo in product(grid, repeat=len(syms)):
        out.append(tuple(zip(syms, combo)))
        if len(out) >= _MULTI_MAX:
            break
    return out


def _parse_claim(lhs_src: str, rhs_src: str):
    from sympy.parsing.sympy_parser import (
        implicit_multiplication_application,
        parse_expr,
        standard_transformations,
    )

    trans = standard_transformations + (implicit_multiplication_application,)
    return parse_expr(lhs_src, transformations=trans), parse_expr(rhs_src, transformations=trans)


def _validated_pair(job):
    from engine.sandbox import validate_expression

    validate_expression(job["lhs"])
    validate_expression(job["rhs"])
    return _parse_claim(job["lhs"], job["rhs"])


def _identity(job):
    from sympy import simplify

    try:
        lhs, rhs = _validated_pair(job)
    except Exception as err:
        return {"status": "unchecked", "tier": "symbolic", "detail": f"parse failed: {err}"}
    try:
        diff = simplify(lhs - rhs)
    except Exception:
        return {"status": "unchecked", "tier": "symbolic", "detail": "simplify budget exceeded or unsupported"}
    if diff == 0:
        return {"status": "checked", "tier": "symbolic", "detail": "simplify(lhs - rhs) == 0"}
    sample = _sample(job)
    if sample["status"] == "checked":
        return {"status": "checked", "tier": "sampled", "detail": sample["detail"]}
    if sample["status"] == "failed":
        return {"status": "failed", "tier": "sampled", "detail": sample["detail"]}
    return {"status": "unchecked", "tier": "sampled", "detail": sample["detail"]}


def _finite_number(expr):
    """Complex value of a fully-bound expression, or None when non-finite/undecidable."""
    try:
        value = complex(expr.evalf(30))
    except Exception:
        return None
    if value != value:  # nan
        return None
    if abs(value) == float("inf"):
        return None
    return value


def _sample(job):
    """Sampled equality: substitute locked assignments for ALL free symbols; numeric compare.

    Any assignment where either side fails to evaluate to a finite number is
    skipped (branch cuts / poles). A mismatch is reported only when both sides
    are finite and differ by more than _TOL (relative to the larger side) — an
    unparseable or unevaluable claim is `unchecked`, never `failed`.
    """
    from sympy import simplify

    try:
        lhs, rhs = _validated_pair(job)
    except Exception as err:
        return {"status": "unchecked", "tier": "sampled", "detail": f"parse failed: {err}"}
    free = lhs.free_symbols | rhs.free_symbols
    if not free:
        left, right = _finite_number(lhs), _finite_number(rhs)
        if left is None or right is None:
            return {"status": "checked" if simplify(lhs - rhs) == 0 else "failed", "tier": "symbolic", "detail": "constant comparison"}
        same = abs(left - right) <= _TOL * max(1.0, abs(left), abs(right))
        return {"status": "checked" if same else "failed", "tier": "sampled", "detail": "constant comparison"}

    checked_count = 0
    for assignment in _assignments(free):
        try:
            left = _finite_number(lhs.subs(dict(assignment)))
            right = _finite_number(rhs.subs(dict(assignment)))
        except Exception:
            continue
        if left is None or right is None:
            continue
        if abs(left - right) > _TOL * max(1.0, abs(left), abs(right)):
            witness = ", ".join(f"{sym}={val}" for sym, val in assignment)
            return {"status": "failed", "tier": "sampled", "detail": f"witness: {witness}"}
        checked_count += 1
    if checked_count < 3:
        return {"status": "unchecked", "tier": "sampled", "detail": "domain eliminated all sample points"}
    return {"status": "checked", "tier": "sampled", "detail": f"{checked_count} sampled assignments agreed"}


_UNIT_CHARS = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789. _*/^()-+µ°%")


def _units(job):
    import pint

    for key in ("lhs", "rhs"):
        src = job[key]
        if len(src) > 120 or any(c not in _UNIT_CHARS for c in src):
            return {"status": "unchecked", "tier": "units", "detail": f"unsafe or overlong quantity string ({key})"}

    ureg = pint.UnitRegistry()
    try:
        q_lhs = ureg(job["lhs"])
        q_rhs = ureg(job["rhs"])
    except Exception:
        return {"status": "unchecked", "tier": "units", "detail": "unparseable quantity"}
    if q_lhs.dimensionality == q_rhs.dimensionality:
        return {"status": "checked", "tier": "units", "detail": f"both {q_lhs.dimensionality}"}
    return {
        "status": "failed",
        "tier": "units",
        "detail": f"unit mismatch: {q_lhs.units} vs {q_rhs.units}",
    }


def _parse_expression(job):
    """Parse a compute expression. A bare `a = b` splits into Eq(a, b)."""
    from sympy import Eq
    from sympy.parsing.sympy_parser import (
        implicit_multiplication_application,
        parse_expr,
        standard_transformations,
    )

    from engine.sandbox import validate_expression

    src = job["expression"]
    # bare '=' splits into sides; '=='/'!='/'<=' etc. are comparisons, kept whole-ish by splitting on single '='
    if "=" in src and not any(op in src for op in ("==", "!=", "<=", ">=")):
        lhs_src, rhs_src = (part.strip() for part in src.split("=", 1))
        validate_expression(lhs_src)
        validate_expression(rhs_src)
        trans = standard_transformations + (implicit_multiplication_application,)
        return Eq(
            parse_expr(lhs_src.strip(), transformations=trans),
            parse_expr(rhs_src.strip(), transformations=trans),
        )
    trans = standard_transformations + (implicit_multiplication_application,)
    validate_expression(src)
    return parse_expr(src, transformations=trans)


def _sympy_latex(expr) -> str:
    from sympy import latex

    return latex(expr)


def _compute_solve(job):
    from sympy import Eq, symbols
    from sympy import solve as sp_solve
    from sympy import simplify

    var = symbols(job.get("variable") or "x")
    expr = _parse_expression(job)
    if isinstance(expr, Eq):
        equation, residual = expr, expr.lhs - expr.rhs
    else:
        equation, residual = Eq(expr, 0), expr
    try:
        solutions = sp_solve(equation, var)
    except Exception as err:
        return {"status": "unchecked", "tier": "symbolic", "detail": f"solve failed: {err}"}
    verdicts = [simplify(residual.subs(var, s)).is_zero for s in solutions]
    if verdicts and all(v is True for v in verdicts):
        step_status = "checked"
        step_detail = "back-substitution verified"
    elif any(v is False for v in verdicts):
        step_status = "failed"
        step_detail = "back-substitution failed"
    else:
        step_status = "unchecked"
        step_detail = "back-substitution undecidable"
    return {
        "status": "ok",
        "steps": [
            {"latex": rf"Solve for {var.name}:", "status": "unchecked"},
            {"latex": _sympy_latex(equation), "status": "unchecked"},
            {
                "latex": ", ".join(_sympy_latex(s) for s in solutions) or "no solution",
                "status": step_status,
                "detail": step_detail,
            },
        ],
        "solution_latex": ", ".join(_sympy_latex(s) for s in solutions) or "no solution",
    }


def _compute_diff(job):
    from sympy import diff, symbols

    var = symbols(job.get("variable") or "x")
    expr = _parse_expression(job)
    try:
        d = diff(expr, var)
    except Exception as err:
        return {"status": "unchecked", "tier": "symbolic", "detail": f"diff failed: {err}"}
    return {
        "status": "ok",
        "steps": [
            {"latex": rf"\frac{{d}}{{d{var.name}}} \left({_sympy_latex(expr)} \right)", "status": "unchecked"},
            {"latex": _sympy_latex(d), "status": "checked", "detail": "derived by SymPy differentiation"},
        ],
        "solution_latex": _sympy_latex(d),
    }


def _compute_integrate(job):
    from sympy import diff, integrate, symbols, simplify

    var = symbols(job.get("variable") or "x")
    expr = _parse_expression(job)
    try:
        integ = integrate(expr, var)
    except Exception as err:
        return {"status": "unchecked", "tier": "symbolic", "detail": f"integrate failed: {err}"}
    # an antiderivative is a claim too — verify by differentiating it back
    try:
        verdict = simplify(diff(integ, var) - expr)
        if verdict.is_zero is True:
            step_status, step_detail = "checked", "differentiated back matches the integrand"
        elif verdict.is_zero is False:
            step_status, step_detail = "failed", "differentiated back differs from the integrand"
        else:
            step_status, step_detail = "unchecked", "back-substitution undecidable"
    except Exception:
        step_status, step_detail = "unchecked", "back-substitution undecidable"
    return {
        "status": "ok",
        "steps": [
            {"latex": rf"\int {_sympy_latex(expr)} \, d{var.name}", "status": "unchecked"},
            {"latex": _sympy_latex(integ) + " + C", "status": step_status, "detail": step_detail},
        ],
        "solution_latex": _sympy_latex(integ) + " + C",
    }


_HANDLERS = {
    "identity": _identity,
    "sample": _sample,
    "units": _units,
    "compute_solve": _compute_solve,
    "compute_diff": _compute_diff,
    "compute_integrate": _compute_integrate,
}


def main() -> None:
    _apply_rlimits()
    try:
        job = json.loads(sys.stdin.read())
    except Exception as err:
        print(json.dumps({"ok": False, "error": f"bad_job: {str(err)[:200]}"}))
        return
    op = job.get("op", "")
    handler = _HANDLERS.get(op)
    if handler is None:
        print(json.dumps({"ok": False, "error": "unsupported_op"}))
        return
    try:
        print(json.dumps(handler(job)))
    except Exception as err:  # never leak tracebacks outward
        print(json.dumps({"ok": False, "error": f"{type(err).__name__}: {str(err)[:200]}"}))


if __name__ == "__main__":
    main()
