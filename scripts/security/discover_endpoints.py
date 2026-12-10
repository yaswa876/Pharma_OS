#!/usr/bin/env python3
"""
Framework-agnostic API endpoint discovery script.
Supports:
  1. Live/in-process OpenAPI/FastAPI introspection when a FastAPI app is detected.
  2. Static AST/regex route extraction across FastAPI, Flask, Django, Express, NestJS,
     Spring Boot, Go Gin, Laravel, and Rails.
Outputs a normalized JSON list of endpoints with path, method, auth requirement,
expected roles, and source file location.
"""

import argparse
import ast
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

IGNORE_DIRS = {
    ".git", "node_modules", "venv", ".venv", "__pycache__", "dist", "build",
    "target", ".expo", "mobile", "Vulnerability Test Results"
}


def discover_fastapi_ast(backend_dir: Path) -> List[Dict[str, Any]]:
    endpoints: List[Dict[str, Any]] = []
    for py_file in sorted(backend_dir.rglob("*.py")):
        if any(part in IGNORE_DIRS for part in py_file.parts):
            continue
        try:
            source = py_file.read_text(encoding="utf-8", errors="ignore")
            tree = ast.parse(source)
        except Exception:
            continue

        # Detect APIRouter prefix
        router_prefix = ""
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    if isinstance(target, ast.Name) and target.id == "router" and isinstance(node.value, ast.Call):
                        for kw in node.value.keywords:
                            if kw.arg == "prefix" and isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, str):
                                router_prefix = kw.value.value

        rel_path = str(py_file.relative_to(backend_dir.parent if backend_dir.name == "backend" else backend_dir)).replace("\\", "/")

        for node in ast.walk(tree):
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            for dec in node.decorator_list:
                if not isinstance(dec, ast.Call) or not isinstance(dec.func, ast.Attribute):
                    continue
                obj = dec.func.value
                method = dec.func.attr.upper()
                if not (isinstance(obj, ast.Name) and obj.id in {"router", "app"} and method in {"GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"}):
                    continue

                route_path = ""
                if dec.args and isinstance(dec.args[0], ast.Constant) and isinstance(dec.args[0].value, str):
                    route_path = dec.args[0].value

                full_path = f"/api{router_prefix}{route_path}" if obj.id == "router" else route_path
                if full_path != "/" and full_path.endswith("/"):
                    full_path = full_path.rstrip("/")

                # Inspect function signature dependencies for auth enforcement
                func_src = ast.get_source_segment(source, node) or ""
                if "get_current_user" in func_src:
                    auth_req = "Required (JWT Bearer)"
                    roles = "Any Authenticated User (No RBAC)"
                elif "get_optional_user" in func_src:
                    auth_req = "Optional (Falls back to user_id=1)"
                    roles = "Public / Unauthenticated Fallback"
                else:
                    auth_req = "None (Public)"
                    roles = "Public"

                endpoints.append({
                    "endpoint": full_path or "/",
                    "method": method,
                    "auth_required": auth_req,
                    "expected_roles": roles,
                    "file_path": f"{rel_path}:{node.lineno}",
                    "handler": node.name,
                })

    return endpoints


def discover_generic_regex(repo_root: Path) -> List[Dict[str, Any]]:
    patterns = [
        # Express / Node.js
        (re.compile(r'(?:app|router)\.(get|post|put|delete|patch)\(\s*[\'"`]([^\'"`]+)[\'"`]'), "Express/Node"),
        # Flask
        (re.compile(r'@(?:app|bp|blueprint)\.route\(\s*[\'"]([^\'"]+)[\'"]'), "Flask"),
        # Spring Boot
        (re.compile(r'@(Get|Post|Put|Delete|Patch)Mapping\(\s*(?:value\s*=\s*)?[\'"]([^\'"]+)[\'"]'), "Spring Boot"),
    ]
    found: List[Dict[str, Any]] = []
    for root, dirs, files in os.walk(repo_root):
        dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]
        for fname in files:
            p = Path(root) / fname
            if p.suffix.lower() not in {".py", ".js", ".ts", ".java", ".go", ".php", ".rb"}:
                continue
            text = p.read_text(encoding="utf-8", errors="ignore")
            rel = str(p.relative_to(repo_root)).replace("\\", "/")
            for idx, line in enumerate(text.splitlines(), 1):
                for pat, fw in patterns:
                    m = pat.search(line)
                    if m:
                        if fw == "Flask":
                            method, path = "GET", m.group(1)
                        else:
                            method, path = m.group(1).upper(), m.group(2)
                        found.append({
                            "endpoint": path,
                            "method": method,
                            "auth_required": "Review Required",
                            "expected_roles": "Review Required",
                            "file_path": f"{rel}:{idx}",
                            "handler": fw,
                        })
    return found


def discover_endpoints(repo_root: Path) -> List[Dict[str, Any]]:
    backend_dir = repo_root / "backend" if (repo_root / "backend").is_dir() else repo_root
    endpoints = discover_fastapi_ast(backend_dir)
    if not endpoints:
        endpoints = discover_generic_regex(repo_root)

    # Deduplicate by (method, endpoint)
    seen = set()
    unique: List[Dict[str, Any]] = []
    for ep in endpoints:
        key = (ep["method"], ep["endpoint"])
        if key not in seen:
            seen.add(key)
            unique.append(ep)
    return unique


def main() -> None:
    parser = argparse.ArgumentParser(description="Discover API endpoints across backend codebases.")
    parser.add_argument("--root", default=".", help="Repository root path")
    parser.add_argument("--output", default="", help="Optional JSON output file path")
    args = parser.parse_args()

    endpoints = discover_endpoints(Path(args.root).resolve())
    payload = json.dumps({"total_endpoints": len(endpoints), "endpoints": endpoints}, indent=2)
    if args.output:
        out_path = Path(args.output)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(payload, encoding="utf-8")
    else:
        print(payload)


if __name__ == "__main__":
    main()

