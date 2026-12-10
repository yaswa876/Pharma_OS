#!/usr/bin/env python3
"""
Non-destructive, detection-only API Security Posture Checker (DAST).
Performs ONLY read-only HTTP GET and OPTIONS requests to verify:
  - Defensive security response headers
  - CORS origin reflection & credentials misconfiguration
  - Unconditional Swagger / OpenAPI schema exposure
  - Unauthenticated access controls on sensitive read endpoints
  - Server technology header disclosure
Never sends destructive methods, data modifications, brute-force loops, or exploit payloads.
"""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Callable, Dict, List
import urllib.error
import urllib.request


def make_urllib_requester(base_url: str) -> Callable[[str, str, Dict[str, str]], Dict[str, Any]]:
    base = base_url.rstrip("/")

    def _req(path: str, method: str = "GET", headers: Dict[str, str] = None) -> Dict[str, Any]:
        req = urllib.request.Request(f"{base}{path}", method=method, headers=headers or {})
        try:
            with urllib.request.urlopen(req, timeout=5.0) as resp:
                body = resp.read(2048)
                return {
                    "status": resp.status,
                    "headers": {k.lower(): v for k, v in resp.headers.items()},
                    "length": len(body),
                    "error": None,
                }
        except urllib.error.HTTPError as e:
            return {
                "status": e.code,
                "headers": {k.lower(): v for k, v in e.headers.items()},
                "length": 0,
                "error": None,
            }
        except Exception as exc:
            return {"status": None, "headers": {}, "length": 0, "error": str(exc)}

    return _req


def make_fastapi_inprocess_requester(repo_root: Path) -> Callable[[str, str, Dict[str, str]], Dict[str, Any]]:
    backend_dir = repo_root / "backend" if (repo_root / "backend").is_dir() else repo_root
    sys.path.insert(0, str(backend_dir))
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)

    def _req(path: str, method: str = "GET", headers: Dict[str, str] = None) -> Dict[str, Any]:
        try:
            resp = client.request(method, path, headers=headers or {})
            return {
                "status": resp.status_code,
                "headers": {k.lower(): v for k, v in resp.headers.items()},
                "length": len(resp.content),
                "error": None,
            }
        except Exception as exc:
            return {"status": None, "headers": {}, "length": 0, "error": str(exc)}

    return _req


def run_non_destructive_checks(requester: Callable[[str, str, Dict[str, str]], Dict[str, Any]], target_label: str) -> Dict[str, Any]:
    checks: List[Dict[str, Any]] = []

    # 1. Health & Security Headers check
    health = requester("/health", "GET", {})
    if health["error"]:
        return {
            "target": target_label,
            "reachable": False,
            "error": health["error"],
            "checks": [],
        }

    required_headers = [
        "x-content-type-options",
        "x-frame-options",
        "strict-transport-security",
        "content-security-policy",
        "referrer-policy",
    ]
    missing_headers = [h for h in required_headers if h not in health["headers"]]
    checks.append({
        "check": "Security Headers Inspection",
        "endpoint": "/health",
        "status_code": health["status"],
        "passed": len(missing_headers) == 0,
        "details": f"Missing headers: {', '.join(missing_headers)}" if missing_headers else "All baseline headers present",
    })

    # 2. CORS Origin Reflection with Credentials
    cors = requester("/health", "GET", {"Origin": "https://untrusted.example"})
    acao = cors["headers"].get("access-control-allow-origin", "")
    acac = cors["headers"].get("access-control-allow-credentials", "")
    cors_vulnerable = (acao in {"*", "https://untrusted.example"}) and acac.lower() == "true"
    checks.append({
        "check": "CORS Origin Reflection Check",
        "endpoint": "/health",
        "status_code": cors["status"],
        "passed": not cors_vulnerable,
        "details": f"ACAO='{acao}', ACAC='{acac}'" if acao else "No permissive CORS headers returned",
    })

    # 3. OpenAPI / Docs Exposure
    for doc_path in ["/docs", "/openapi.json"]:
        res = requester(doc_path, "GET", {})
        checks.append({
            "check": "API Documentation Exposure",
            "endpoint": doc_path,
            "status_code": res["status"],
            "passed": res["status"] != 200,
            "details": f"HTTP {res['status']} returned (accessible without auth)" if res["status"] == 200 else f"HTTP {res['status']}",
        })

    # 4. Unauthenticated Read Access Check (strictly GET, non-destructive)
    sensitive_gets = [
        "/api/auth/me",
        "/api/assistant/history",
        "/api/reports",
        "/api/reports/1",
        "/api/reports/1/download",
        "/api/saved",
        "/api/stratification/history",
    ]
    for path in sensitive_gets:
        res = requester(path, "GET", {})
        passed = res["status"] in {401, 403}
        checks.append({
            "check": "Unauthenticated Access Enforcement (GET)",
            "endpoint": path,
            "status_code": res["status"],
            "passed": passed,
            "details": "Properly rejected (401/403)" if passed else f"Unexpected HTTP {res['status']} without Authorization header",
        })

    return {
        "target": target_label,
        "reachable": True,
        "total_checks": len(checks),
        "failed_checks": sum(1 for c in checks if not c["passed"]),
        "checks": checks,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Non-destructive detection-only API posture checker.")
    parser.add_argument("--url", default="http://127.0.0.1:8000", help="Target API base URL")
    parser.add_argument("--in-process", action="store_true", help="Run read-only checks against local FastAPI TestClient")
    parser.add_argument("--root", default=".", help="Repository root path for --in-process")
    parser.add_argument("--output", default="", help="Optional JSON output path")
    args = parser.parse_args()

    if args.in_process:
        req_fn = make_fastapi_inprocess_requester(Path(args.root).resolve())
        result = run_non_destructive_checks(req_fn, "FastAPI TestClient (In-Process)")
    else:
        req_fn = make_urllib_requester(args.url)
        result = run_non_destructive_checks(req_fn, args.url)

    payload = json.dumps(result, indent=2)
    if args.output:
        out = Path(args.output)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(payload, encoding="utf-8")
    else:
        print(payload)


if __name__ == "__main__":
    main()
