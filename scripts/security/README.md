# Backend Security Assessment Toolkit — Setup & Usage

This directory contains framework-agnostic security discovery, static analysis (SAST), non-destructive API posture verification, and report generation scripts used both locally and in `.github/workflows/security-review.yml`.

## Scripts Overview

| Script | Purpose |
| :--- | :--- |
| `detect_stack.py` | Automatically identifies backend language, framework, ORM, database, auth mechanisms, and external integrations. |
| `discover_endpoints.py` | Extracts REST API endpoints, HTTP methods, authentication requirements, and controller locations. |
| `sast_check.py` | Runs defensive static code, secret, configuration, and dependency hygiene checks (no exploit payloads). |
| `dast_check.py` | Performs strictly read-only (`GET`/`OPTIONS`) security header, CORS reflection, Swagger exposure, and unauthenticated read checks. |
| `generate_reports.py` | Generates Markdown & Excel reports (`security-review.md`, `executive-summary.md`, `dependency-report.md`, `endpoint-inventory.xlsx`, `findings.xlsx`) in `Vulnerability Test Results/`. |

## Prerequisites

- Python 3.10+
- `openpyxl` (already included in `backend/requirements.txt`)

Optional CLI scanners (automatically integrated in GitHub Actions):
- `semgrep` (`pip install semgrep`)
- `pip-audit` (`pip install pip-audit`)
- `trivy`
- `gitleaks`

## Running Locally

From the repository root (`pharmaos/`):

```powershell
# 1. Optional: run non-destructive posture checks against a running backend or FastAPI TestClient
.\backend\venv\Scripts\python.exe scripts\security\dast_check.py --in-process --root . --output dast.json

# Or against a live staging URL (read-only GET/OPTIONS):
# .\backend\venv\Scripts\python.exe scripts\security\dast_check.py --url http://127.0.0.1:8000 --output dast.json

# 2. Generate all Markdown & Excel reports in "Vulnerability Test Results/"
.\backend\venv\Scripts\python.exe scripts\security\generate_reports.py --root . --dast dast.json
```

To enforce the Critical-only CI gate locally, append `--fail-on-critical` (exits with code `1` only if Critical findings > 0).

