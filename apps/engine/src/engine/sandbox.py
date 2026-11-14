"""AST whitelist for expressions evaluated by the engine.

Everything model- or user-derived is validated here BEFORE eval. The eval
surface is therefore limited to arithmetic, comparisons handled as Eq(), and
whitelisted function calls on whitelisted names.
"""

import ast

ALLOWED_CALLS = {
    "solve", "diff", "integrate", "simplify", "expand", "factor", "limit",
    "Eq", "Abs", "sqrt", "sin", "cos", "tan", "sec", "csc", "cot",
    "asin", "acos", "atan", "sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
    "exp", "log", "ln", "Rational", "floor", "Ceiling", "sign", "Symbol",
    "summation", "product", "Matrix", "And", "Or", "Not", "Mod", "gcd",
}
ALLOWED_NAMES = ALLOWED_CALLS | {
    "x", "y", "z", "t", "n", "i", "k", "m", "a", "b", "c", "d",
    "pi", "E", "I", "oo", "nan", "true", "false",
}
_ALLOWED_NODES = (
    ast.Expression, ast.BinOp, ast.UnaryOp, ast.Constant, ast.Name,
    ast.Call, ast.Load, ast.List, ast.Tuple, ast.Compare,
)
_BINOP_OK = (ast.Add, ast.Sub, ast.Mult, ast.Div, ast.Pow, ast.Mod, ast.FloorDiv)
_UNARY_OK = (ast.UAdd, ast.USub)
_CMP_OK = (ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE)


class UnsafeExpression(ValueError):
    pass


def validate_expression(src: str) -> str:
    """Return the expression if it passes the whitelist; raise otherwise."""
    if len(src) > 2000:
        raise UnsafeExpression("expression too long")
    try:
        tree = ast.parse(src, mode="eval")
    except SyntaxError as err:
        raise UnsafeExpression(f"syntax: {err.msg}") from err

    for node in ast.walk(tree):
        # operator nodes are reached only via BinOp/Compare and validated there
        if isinstance(node, (ast.operator, ast.unaryop, ast.cmpop)):
            continue
        if not isinstance(node, _ALLOWED_NODES):
            raise UnsafeExpression(f"node {type(node).__name__} not allowed")
        if isinstance(node, ast.BinOp) and not isinstance(node.op, _BINOP_OK):
            raise UnsafeExpression("binary operator not allowed")
        if isinstance(node, ast.UnaryOp) and not isinstance(node.op, _UNARY_OK):
            raise UnsafeExpression("unary operator not allowed")
        if isinstance(node, ast.Compare):
            for op in node.ops:
                if not isinstance(op, _CMP_OK):
                    raise UnsafeExpression("comparison not allowed")
        if isinstance(node, ast.Name):
            if node.id not in ALLOWED_NAMES:
                raise UnsafeExpression(f"name {node.id!r} not allowed")
        if isinstance(node, ast.Call):
            if not isinstance(node.func, ast.Name):
                raise UnsafeExpression("only direct calls to whitelisted functions")
            if node.func.id not in ALLOWED_CALLS:
                raise UnsafeExpression(f"call {node.func.id!r} not whitelisted")
            if node.keywords:
                raise UnsafeExpression("keyword arguments not allowed")
        if isinstance(node, ast.Attribute):
            raise UnsafeExpression("attribute access not allowed")
    return src
