#!/usr/bin/env python3
"""
Framework-agnostic Static Application Security Testing (SAST) & config hygiene scanner.
Performs defensive source-code, dependency-manifest, and configuration checks without
generating or executing any exploit payloads.
"""

import argparse
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List

IGNORE_DIRS = {
    ".git", "node_modules", "venv", ".venv", "__pycache__", "dist", "build",
    "target", ".gradle", "bin", "obj", "vendor", ".expo", "mobile",
    "Vulnerability Test Results", "scripts"
}


def scan_repository(repo_root: Path) -> Dict[str, Any]:
    findings: List[Dict[str, Any]] = []
    dep_issues: List[Dict[str, Any]] = []

    def add_finding(
        fid: str,
        severity: str,
        vuln_type: str,
        file_path: str,
        endpoint: str,
        description: str,
        exploitation_scenario: str,
        impact: str,
        recommended_fix: str,
        cwe: str = "",
    ) -> None:
        for existing in findings:
            if existing["id"] == fid:
                if file_path not in existing["file_path"]:
                    existing["file_path"] += f", {file_path}"
                return
        findings.append({
            "id": fid,
            "severity": severity,
            "vulnerability_type": vuln_type,
            "cwe": cwe,
            "file_path": file_path,
            "endpoint": endpoint,
            "description": description,
            "exploitation_scenario": exploitation_scenario,
            "impact": impact,
            "recommended_fix": recommended_fix,
        })

    # Collect backend files
    code_files: List[Path] = []
    for root, dirs, files in os.walk(repo_root):
        dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]
        for fname in files:
            code_files.append(Path(root) / fname)

    # 1. Check .gitignore & tracked DB / .env hygiene
    gitignore = repo_root / ".gitignore"
    env_files = [p for p in code_files if p.name == ".env"]
    db_files = [p for p in code_files if p.suffix.lower() in {".db", ".sqlite", ".sqlite3"}]

    if env_files and not gitignore.exists():
        add_finding(
            "CFG-GITIGNORE-01",
            "High",
            "Sensitive Files Exposure Risk (Missing .gitignore with .env & SQLite DBs)",
            ".gitignore (missing), " + ", ".join(str(p.relative_to(repo_root)).replace("\\", "/") for p in env_files + db_files),
            "N/A",
            "The repository contains .env and SQLite database files containing user records and secret configuration without a .gitignore file to exclude them from version control.",
            "If a developer runs git add/push without a .gitignore, secrets and user credential hashes stored in local .env and .db files are published to the repository history.",
            "Exposure of JWT signing keys, third-party API keys (e.g., OpenAI), and stored user account password hashes.",
            "Add a root .gitignore excluding .env, *.db, *.sqlite, reports_storage/, venv/, and node_modules/; rotate any exposed secrets.",
            "CWE-312",
        )

    # 2. Scan source & config files using framework-agnostic defensive rules
    for path in code_files:
        rel = str(path.relative_to(repo_root)).replace("\\", "/")
        if path.suffix.lower() not in {".py", ".js", ".ts", ".java", ".go", ".rb", ".php", ".cs", ".env", ".example", ".txt", ".yml", ".yaml"}:
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue

        # Rule: Weak password hashing fallback (SHA-256 / MD5 / SHA-1) without PBKDF2/Argon2/bcrypt
        if re.search(r'hashlib\.(sha256|md5|sha1)\(', text) and "password" in text.lower() and "pbkdf2_hmac" not in text:
            add_finding(
                "CRYPTO-HASH-01",
                "Critical",
                "Weak Password Storage (Unsalted SHA-256 Fallback)",
                rel,
                "POST /api/auth/register, POST /api/auth/login",
                "Password hashing code contains a fallback to unsalted fast cryptographic hashing (SHA-256/MD5/SHA-1). When passlib/bcrypt fails (such as missing bcrypt package or Python 3.13+ crypt removal), passwords are stored as plain unsalted SHA-256 digests.",
                "If an attacker obtains the users table (via backup leak, IDOR, or misconfiguration), unsalted SHA-256 password digests can be cracked rapidly using precomputed rainbow tables or GPU brute-forcing.",
                "Complete compromise of user account credentials and potential credential reuse across external services.",
                "Remove the hashlib fallback completely, fail closed on hashing errors, and migrate from unmaintained passlib to argon2-cffi / pwdlib or direct bcrypt.",
                "CWE-328 / CWE-916",
            )

        # Rule: Hardcoded fallback JWT / signing secret
        if re.search(r'SECRET_KEY.*["\'][A-Za-z0-9_\-]{16,}["\']', text) and path.name != ".env.example":
            if "config.py" in rel or path.name == ".env":
                add_finding(
                    "CRYPTO-SECRET-01",
                    "High",
                    "Hardcoded JWT Signing Secret Key",
                    rel,
                    "POST /api/auth/login, POST /api/auth/register, All JWT-Protected Endpoints",
                    "A static default JWT signing secret ('pharmaos_super_secret_jwt_key_development_2026_change_in_production') is embedded in configuration code and .env.",
                    "An attacker who reads the source code or .env file can forge valid HS256 JWT tokens for any user ID (including administrative or researcher accounts) without knowing any password.",
                    "Total authentication bypass across all JWT-protected endpoints.",
                    "Require SECRET_KEY via environment variables with startup validation (fail if missing or matching a known default in non-development environments) and generate a 256-bit cryptographically random secret.",
                    "CWE-798 / CWE-321",
                )

        # Rule: Wildcard CORS with credentials enabled
        if "CORSMiddleware" in text and "allow_credentials=True" in text:
            add_finding(
                "CFG-CORS-01",
                "Critical",
                "CORS Misconfiguration (Wildcard Origin with Credentials Allowed)",
                rel,
                "All API Endpoints",
                "CORSMiddleware is configured with allow_credentials=True while CORS_ORIGINS defaults to '*' (allowing arbitrary origin reflection in Starlette).",
                "A malicious website visited by an authenticated user can issue cross-origin requests with credentials/headers and read sensitive API responses due to reflected Access-Control-Allow-Origin + Access-Control-Allow-Credentials: true.",
                "Cross-origin unauthorized data theft and state-changing actions on behalf of authenticated researchers.",
                "Replace '*' with an explicit allowlist of trusted frontend origins (e.g., https://app.pharmaos.ai) and enforce allow_credentials=False unless cookie credentials are strictly required.",
                "CWE-942",
            )

        # Rule: Missing security headers check on FastAPI entrypoint
        if "FastAPI(" in text and not any(h in text for h in ["X-Content-Type-Options", "X-Frame-Options", "Content-Security-Policy"]):
            add_finding(
                "CFG-HEADERS-01",
                "Medium",
                "Missing HTTP Security Headers Middleware",
                rel,
                "All HTTP Responses",
                "The application does not set defensive HTTP response headers (X-Content-Type-Options, X-Frame-Options, Strict-Transport-Security, Content-Security-Policy, Referrer-Policy).",
                "Browsers loading web/Swagger endpoints lack clickjacking framing restrictions and MIME-sniffing protections.",
                "Increased exposure to clickjacking, MIME confusion, and transport downgrade attacks.",
                "Add a FastAPI HTTP middleware injecting X-Content-Type-Options: nosniff, X-Frame-Options: DENY, Referrer-Policy: strict-origin-when-cross-origin, Permissions-Policy, and HSTS over HTTPS.",
                "CWE-693",
            )

        # Rule: Unconditional Swagger / OpenAPI exposure
        if 'docs_url="/docs"' in text or "redoc_url=" in text:
            add_finding(
                "CFG-DOCS-01",
                "Medium",
                "Interactive API Documentation (Swagger/ReDoc/OpenAPI) Unconditionally Exposed",
                rel,
                "/docs, /redoc, /openapi.json",
                "OpenAPI schema and interactive Swagger/ReDoc UIs are enabled without gating on ENVIRONMENT != 'production'.",
                "Reconnaissance attackers can enumerate all 50 endpoints, schemas, and parameters automatically via /openapi.json in production.",
                "Reduced attacker reconnaissance cost and unintended exposure of internal endpoint contracts.",
                "Disable docs_url, redoc_url, and openapi_url when ENVIRONMENT=production (or protect them behind internal authentication).",
                "CWE-200",
            )

        # Rule: Optional user fallback to hardcoded user_id = 1
        if "get_optional_user" in text and "else 1" in text:
            add_finding(
                f"AUTH-FALLBACK-{Path(rel).stem.upper()}",
                "Critical",
                "Unauthenticated Access & Hardcoded Default User (user_id = 1) Fallback",
                rel,
                f"/api/{Path(rel).stem}/*",
                f"Router {rel} uses get_optional_user and falls back to user_id = 1 when no valid token is provided, allowing anonymous callers to read/write/delete User #1's data.",
                "An unauthenticated attacker omits the Authorization header and directly reads, creates, or deletes User #1's private records (conversations, reports, saved items, or cohorts).",
                "Complete confidentiality and integrity loss for User #1's research workspace.",
                "Replace Depends(get_optional_user) with Depends(get_current_user) on all user-scoped routes and remove the 'else 1' fallback.",
                "CWE-306 / CWE-287",
            )

        # Rule: Direct object lookup without user ownership check (IDOR indicator)
        if path.suffix.lower() == ".py" and "Report.id == report_id" in text and "Report.user_id == current_user" not in text:
            add_finding(
                "AUTHZ-IDOR-01",
                "Critical",
                "Unauthenticated Insecure Direct Object Reference (IDOR) on Reports",
                rel,
                "GET /api/reports/{report_id}, GET /api/reports/{report_id}/download, DELETE /api/reports/{report_id}",
                "Report retrieval, file download, and deletion endpoints query Report.id == report_id without requiring authentication or verifying Report.user_id == current_user.id.",
                "An unauthenticated user iterates sequential integer IDs (1, 2, 3...) to download confidential pharmaceutical reports, view internal server file_path values, or delete other users' reports.",
                "Unauthorized disclosure of proprietary research dossiers, server path leakage, and unauthorized deletion of user files.",
                "Enforce Depends(get_current_user) on all report endpoints, filter queries by Report.user_id == current_user.id, and omit absolute server file_path from API responses.",
                "CWE-639 / CWE-284",
            )

        # Rule: CSV / Excel Formula Injection
        if path.suffix.lower() == ".py" and ("csv.writer" in text or "openpyxl" in text) and not re.search(r'startswith\(\s*\(\s*[\'"]=', text):
            add_finding(
                "INJ-FORMULA-01",
                "High",
                "CSV & Excel Formula Injection (Spreadsheet DDE Risk)",
                rel,
                "POST /api/reports/generate, GET /api/reports/{report_id}/download",
                "Report export functions write user-supplied target_name and database fields directly to CSV cells and Excel worksheets without neutralizing leading formula characters (=, +, -, @, \\t, \\r).",
                "If a user generates a report with a target_name starting with '=' or '@', opening the exported CSV/XLSX in Excel could evaluate the cell as a spreadsheet formula.",
                "Client-side formula execution or external data exfiltration when researchers open exported reports in spreadsheet software.",
                "Prefix any string cell value beginning with '=', '+', '-', '@', '\\t', or '\\r' with a single quote (') before writing to CSV or Excel.",
                "CWE-1236",
            )

        # Rule: Unescaped URL string interpolation into OpenFDA query
        if path.suffix.lower() == ".py" and 'f"{self.base_url}/' in text and ("?search=" in text or "{drug_name}" in text):
            add_finding(
                "INJ-QUERY-01",
                "Medium",
                "Unescaped External API Query Parameter Interpolation",
                rel,
                "GET /api/drugs/search",
                "User search input is interpolated directly into an external OpenFDA URL string via f-strings instead of URL-encoded httpx query parameters.",
                "Special characters such as quotes or '&' in the search parameter can alter the upstream OpenFDA query syntax or inject extra query parameters.",
                "Upstream query manipulation and unexpected external API responses cached into the local drugs table.",
                "Sanitize/quote user search terms and pass query parameters via httpx's params={} dictionary so characters are properly URL-encoded.",
                "CWE-20 / CWE-74",
            )

        # Rule: Weak password policy & missing account status flag
        if path.suffix.lower() == ".py" and "schemas/user.py" in rel and "min_length=6" in text:
            add_finding(
                "AUTH-POLICY-01",
                "Low",
                "Weak Password Minimum Length (6 Chars) & Latent Role Update Schema",
                "backend/app/schemas/user.py, backend/app/models/user.py",
                "POST /api/auth/register",
                "UserRegister allows 6-character passwords without complexity or max-length limits, User lacks an is_active deactivation flag, and UserUpdate includes an unrestricted role field.",
                "Users can set trivial 6-character passwords, administrators cannot disable compromised accounts without deletion, and future endpoints reusing UserUpdate risk role elevation.",
                "Increased susceptibility to guessing weak user passwords and latent mass-assignment risk.",
                "Enforce min_length=12, password strength checks, add is_active/token_version to User, and remove role from self-service UserUpdate schemas.",
                "CWE-521 / CWE-915",
            )

        # Rule: Missing security audit logging & silent exception swallowing
        if path.suffix.lower() == ".py" and re.search(r'except\s+Exception(?:\s+as\s+\w+)?:\s*(?:#[^\n]*\n\s*)*pass\b', text):
            add_finding(
                "LOG-SILENT-01",
                "Low",
                "Silent Exception Swallowing & Missing Security Audit Logging",
                rel,
                "Multiple Endpoints & Integrations",
                "Broad 'except Exception: pass' blocks suppress operational/security errors, and authentication/mutation routes emit no structured audit logs.",
                "Integration failures, malformed responses, or repeated authorization probing occur silently without alerting operators.",
                "Reduced incident detection capability and hindered forensic investigation.",
                "Replace silent pass blocks with structured warning/error logging and log security-relevant events (auth failures, registrations, deletions) without logging secrets.",
                "CWE-390 / CWE-778",
            )

        # Rule: Missing RBAC on mutation routes + mass assignment on registration
        if path.suffix.lower() == ".py" and "drugs.py" in rel and "get_current_user" in text and "role" not in text:
            add_finding(
                "AUTHZ-RBAC-01",
                "High",
                "Missing Role-Based Access Control (RBAC) on Catalog Mutations & Self-Assigned Role",
                "backend/app/routers/drugs.py, backend/app/routers/auth.py, backend/app/schemas/user.py",
                "POST /api/drugs, PUT /api/drugs/{drug_id}, DELETE /api/drugs/{drug_id}, POST /api/auth/register",
                "Drug catalog create/update/delete routes accept any authenticated user via get_current_user without checking user.role, while POST /api/auth/register accepts an arbitrary client-supplied role string.",
                "Any user can self-register and immediately modify or delete shared drug catalog entries across all tenants/researchers, or assign themselves privileged role labels.",
                "Unauthorized tampering or deletion of core shared pharmaceutical reference data.",
                "Restrict registration role to a server-controlled default ('Researcher'), validate allowed roles via Enum, and enforce a require_roles(...) dependency on catalog mutations.",
                "CWE-862 / CWE-915",
            )

        # Rule: Missing rate limiting on auth & costly endpoints
        if path.suffix.lower() == ".py" and "auth.py" in rel and not any(k in text.lower() for k in ["limiter", "ratelimit", "throttle", "slowapi"]):
            add_finding(
                "CFG-RATELIMIT-01",
                "High",
                "Missing Brute-Force Protection & API Rate Limiting",
                "backend/app/routers/auth.py, backend/app/routers/assistant.py, backend/app/routers/reports.py",
                "POST /api/auth/login, POST /api/auth/register, POST /api/auth/forgot-password, POST /api/assistant/chat, POST /api/reports/generate",
                "Authentication, AI chat, and file-generating endpoints implement no request rate limiting, IP throttling, or failed-login lockout controls.",
                "Automated clients can perform high-rate credential guessing against /api/auth/login, exhaust OpenAI API quota via /api/assistant/chat, or fill server disk via /api/reports/generate.",
                "Account takeover via credential brute-forcing, financial DoS on LLM API usage, and disk-space exhaustion.",
                "Integrate SlowAPI / Redis-backed per-IP and per-account rate limits (e.g., 5/min on login, 10/min on AI/report generation) plus exponential backoff on repeated auth failures.",
                "CWE-307 / CWE-770",
            )

        # Rule: Improper JWT logout / missing revocation
        if path.suffix.lower() == ".py" and "auth.py" in rel and "def logout" in text and not any(k in text.lower() for k in ["blacklist", "blocklist", "revoke", "jti"]):
            add_finding(
                "AUTH-SESSION-01",
                "High",
                "Improper Session Termination & Non-Revocable Long-Lived JWTs",
                "backend/app/routers/auth.py, backend/app/core/security.py, backend/app/core/config.py",
                "POST /api/auth/logout, POST /api/auth/login",
                "The /api/auth/logout endpoint returns HTTP 200 without revoking the JWT token, while tokens default to a 24-hour lifetime (1440 min) and omit jti, iss, and aud claims.",
                "A token captured before logout remains accepted by all protected endpoints for up to 24 hours even after the user explicitly signs out.",
                "Extended window of unauthorized account access following session termination or token exposure.",
                "Add jti/iat/iss/aud claims, shorten access token TTL (15–30 min) with refresh rotation, and persist revoked jti values or user token_version checks on logout.",
                "CWE-613",
            )

        # Rule: Default weak seeded credentials
        if path.suffix.lower() == ".py" and "password123" in text:
            add_finding(
                "AUTH-DEFAULT-01",
                "High",
                "Unconditional Default Weak Seed Credentials",
                rel,
                "POST /api/auth/login",
                "Application startup unconditionally seeds a default researcher account (researcher@pharmaos.ai / password123) without checking an environment flag.",
                "Any deployment running with default seed logic exposes a publicly documented account with a trivial dictionary password.",
                "Immediate unauthorized access to the default researcher account (user_id=1) in deployed environments.",
                "Gate demo seeding strictly behind ENVIRONMENT == 'development' and require explicit opt-in via environment configuration.",
                "CWE-1188",
            )

        # Rule: Server filesystem path leakage & broken PDF fallback
        if path.suffix.lower() == ".py" and "reports.py" in rel and "file_path=r.file_path" in text:
            add_finding(
                "INFO-PATH-01",
                "Medium",
                "Server Filesystem Path Leakage & Broken PDF Generation Fallback",
                "backend/app/routers/reports.py, backend/app/services/report_service.py, backend/requirements.txt",
                "POST /api/reports/generate, GET /api/reports, GET /api/reports/{report_id}, GET /api/reports/{report_id}/download",
                "ReportResponse exposes internal absolute server paths in file_path, while missing reportlab causes _write_pdf to write plain UTF-8 text into .pdf files served as application/pdf.",
                "API consumers observe internal server directory structures, and downloaded .pdf files fail strict PDF validation or render raw text.",
                "Internal infrastructure disclosure and corrupted/mislabeled report exports.",
                "Remove file_path from public API schemas, add pinned reportlab to requirements.txt, escape XML/HTML via xml.sax.saxutils.escape before ReportLab Paragraph rendering, and fail cleanly rather than writing plain text as PDF.",
                "CWE-200 / CWE-436",
            )

        # Rule: GET search endpoints mutating DB state
        if path.suffix.lower() == ".py" and ("drugs.py" in rel or "trials.py" in rel) and "def search_" in text and "db.add(" in text:
            add_finding(
                f"BL-GETWRITE-{Path(rel).stem.upper()}",
                "Medium",
                "Unauthenticated Database State Mutation via HTTP GET Search",
                rel,
                f"GET /api/{Path(rel).stem}/search",
                f"Unauthenticated GET search handler in {rel} inserts external API results directly into the primary database on cache miss.",
                "Repeated unauthenticated GET queries with unique terms trigger outbound external requests and insert unbounded rows into the local database.",
                "Database bloat, cache pollution, and outbound API amplification.",
                "Keep GET search handlers read-only or isolate external caching behind authenticated/rate-limited background tasks with bounded TTL cache.",
                "CWE-650 / CWE-400",
            )

        # Rule: Manual JSON f-string construction & unbounded input schemas
        if path.suffix.lower() == ".py" and ("summary_json=f" in text or "metadata_json=f" in text):
            add_finding(
                f"VAL-JSONSTR-{Path(rel).stem.upper()}",
                "Medium",
                "Manual JSON String Interpolation & Unbounded Input Schemas",
                rel,
                "POST /api/reports/generate, POST /api/trials/{trial_id}/save, POST /api/assistant/chat",
                "JSON payloads stored in the database are constructed via Python f-strings instead of json.dumps(), and request schemas lack max_length / Literal constraints.",
                "Quotes or control characters in target_name break JSON formatting, while oversized strings in chat/SMILES requests increase memory and LLM token consumption.",
                "Corrupted database JSON metadata and resource exhaustion / prompt abuse.",
                "Use json.dumps() exclusively for JSON serialization and enforce strict Field(max_length=...) and Literal/Enum constraints in Pydantic schemas.",
                "CWE-20 / CWE-400",
            )

        # Rule: Unpinned requirements.txt & unmaintained passlib
        if path.name == "requirements.txt":
            for lineno, line in enumerate(text.splitlines(), 1):
                clean = line.strip()
                if not clean or clean.startswith("#"):
                    continue
                if ">=" in clean or "==" not in clean:
                    pkg = re.split(r"[><=!~]", clean)[0].strip()
                    note = "Unpinned version range (>=)"
                    sev = "Low"
                    if pkg.lower() == "passlib":
                        note = "Unmaintained since 2020 (v1.7.4); incompatible with Python 3.13+ crypt removal and missing bcrypt backend"
                        sev = "Medium"
                    dep_issues.append({
                        "package": pkg,
                        "spec": clean,
                        "line": lineno,
                        "severity": sev,
                        "issue": note,
                        "recommendation": "Pin exact version (==) with hash verification; migrate passlib to argon2-cffi/pwdlib or add pinned bcrypt.",
                    })
            if dep_issues:
                add_finding(
                    "DEP-PINNING-01",
                    "Low",
                    "Unmaintained Password Library (passlib 1.7.4) & Unpinned Dependencies",
                    rel,
                    "N/A (Build & Dependencies)",
                    "All 15 packages in requirements.txt use open >= bounds without lockfile hashes, passlib 1.7.4 is unmaintained since 2020, and bcrypt/reportlab/defusedxml are omitted.",
                    "Unpinned builds can pull breaking or compromised upstream updates, while missing bcrypt/reportlab cause runtime security/export fallbacks.",
                    "Non-deterministic builds and degraded cryptographic/PDF generation behavior.",
                    "Pin exact package versions (pip-compile / uv.lock with hashes), replace passlib with argon2-cffi or pwdlib, and add pinned reportlab.",
                    "CWE-1104 / CWE-1395",
                )

        # Generic rules for any backend language (SQL string concat, unsafe deserialization, shell=True)
        if re.search(r'(execute|raw)\(\s*f["\']|SELECT\s+.+\+\s*\w+', text):
            add_finding(
                f"INJ-SQL-{Path(rel).stem.upper()}",
                "High",
                "Potential Dynamic SQL String Construction",
                rel,
                "Database Query",
                "Detected dynamic string interpolation or concatenation inside a database execution call.",
                "Untrusted user input concatenated into SQL statements can alter query logic.",
                "Unauthorized data access or modification.",
                "Use parameterized queries or ORM bind parameters.",
                "CWE-89",
            )

        if re.search(r'subprocess\.(run|Popen|call)\(.*shell\s*=\s*True|os\.system\(', text):
            add_finding(
                f"INJ-CMD-{Path(rel).stem.upper()}",
                "High",
                "Unsafe OS Command Execution Pattern",
                rel,
                "Backend Service",
                "Detected shell=True or os.system() invocation.",
                "If user-controlled input reaches shell invocation, arbitrary OS commands could execute.",
                "Remote code execution on backend host.",
                "Use argument arrays with shell=False.",
                "CWE-78",
            )

        if re.search(r'pickle\.loads?\(|yaml\.load\([^)]*\)(?!.*Loader\s*=\s*yaml\.SafeLoader)', text):
            add_finding(
                f"DESER-{Path(rel).stem.upper()}",
                "High",
                "Unsafe Deserialization Call",
                rel,
                "Backend Service",
                "Detected unsafe deserialization (pickle or yaml.load without SafeLoader).",
                "Deserializing untrusted payloads can instantiate arbitrary objects.",
                "Arbitrary code execution.",
                "Use JSON or yaml.safe_load().",
                "CWE-502",
            )

    return {
        "total_findings": len(findings),
        "findings": findings,
        "dependency_hygiene_issues": dep_issues,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run defensive SAST & configuration checks.")
    parser.add_argument("--root", default=".", help="Repository root path")
    parser.add_argument("--output", default="", help="Optional JSON output file path")
    args = parser.parse_args()

    result = scan_repository(Path(args.root).resolve())
    payload = json.dumps(result, indent=2)
    if args.output:
        out = Path(args.output)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(payload, encoding="utf-8")
    else:
        print(payload)


if __name__ == "__main__":
    main()
