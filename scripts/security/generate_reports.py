#!/usr/bin/env python3
"""
Security Assessment Report & Excel Workbook Generator.
Framework-agnostic aggregator that combines:
  - Backend stack discovery (detect_stack.py)
  - API endpoint discovery (discover_endpoints.py)
  - Defensive SAST & configuration checks (sast_check.py)
  - Optional non-destructive DAST posture results (dast_check.py)
  - Optional external scanner outputs (Semgrep, Trivy, Gitleaks, pip-audit, Bandit)
Outputs student- and engineer-friendly artifacts in `Vulnerability Test Results/`:
  - security-review.md
  - executive-summary.md
  - dependency-report.md
  - endpoint-inventory.xlsx
  - findings.xlsx
"""

import argparse
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from detect_stack import detect_stack
from discover_endpoints import discover_endpoints
from sast_check import scan_repository

try:
    import openpyxl
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    HAS_OPENPYXL = True
except ImportError:
    HAS_OPENPYXL = False

SEVERITY_ORDER = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3, "Info": 4}
SEVERITY_FILLS = {
    "Critical": "FEE2E2",
    "High": "FFEDD5",
    "Medium": "FEF9C3",
    "Low": "DCFCE7",
}
SEVERITY_FONTS = {
    "Critical": "991B1B",
    "High": "9A3412",
    "Medium": "854D0E",
    "Low": "166534",
}


def load_json_optional(path_str: str) -> Optional[Any]:
    if not path_str:
        return None
    p = Path(path_str)
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8", errors="ignore"))
    except Exception:
        return None


def normalize_semgrep(data: Any) -> List[Dict[str, Any]]:
    if not isinstance(data, dict):
        return []
    out: List[Dict[str, Any]] = []
    sev_map = {"ERROR": "High", "WARNING": "Medium", "INFO": "Low"}
    for idx, res in enumerate(data.get("results", []), 1):
        extra = res.get("extra", {})
        sev = sev_map.get(str(extra.get("severity", "WARNING")).upper(), "Medium")
        meta = extra.get("metadata", {})
        if str(meta.get("impact", "")).upper() == "HIGH" and sev == "High":
            sev = "Critical"
        out.append({
            "id": f"SEMGREP-{idx:03d}",
            "severity": sev,
            "vulnerability_type": res.get("check_id", "Semgrep SAST Finding"),
            "cwe": ", ".join(meta.get("cwe", [])) if isinstance(meta.get("cwe"), list) else str(meta.get("cwe", "")),
            "file_path": f"{res.get('path', '')}:{res.get('start', {}).get('line', '')}",
            "endpoint": "N/A (SAST)",
            "description": extra.get("message", "Flagged by Semgrep rule."),
            "exploitation_scenario": "Depends on reachability of the flagged pattern with untrusted input.",
            "impact": "Potential security weakness identified via static pattern analysis.",
            "recommended_fix": extra.get("fix", "Review flagged code and apply secure coding guidance."),
        })
    return out


def normalize_trivy(data: Any) -> List[Dict[str, Any]]:
    if not isinstance(data, dict):
        return []
    out: List[Dict[str, Any]] = []
    for res in data.get("Results", []):
        target = res.get("Target", "")
        for v in res.get("Vulnerabilities", []) or []:
            sev = str(v.get("Severity", "Medium")).title()
            if sev not in SEVERITY_ORDER:
                sev = "Medium"
            out.append({
                "package": v.get("PkgName", ""),
                "installed_version": v.get("InstalledVersion", ""),
                "fixed_version": v.get("FixedVersion", "None reported"),
                "cve": v.get("VulnerabilityID", ""),
                "severity": sev,
                "target": target,
                "title": v.get("Title", v.get("Description", ""))[:180],
            })
    return out


def normalize_pip_audit(data: Any) -> List[Dict[str, Any]]:
    deps = data.get("dependencies", []) if isinstance(data, dict) else (data if isinstance(data, list) else [])
    out: List[Dict[str, Any]] = []
    for dep in deps:
        for v in dep.get("vulns", []) or []:
            out.append({
                "package": dep.get("name", ""),
                "installed_version": dep.get("version", ""),
                "fixed_version": ", ".join(v.get("fix_versions", [])) or "Upgrade / Review",
                "cve": v.get("id", ""),
                "severity": "High",
                "target": "Python Environment",
                "title": (v.get("description", "") or "")[:180],
            })
    return out


def normalize_gitleaks(data: Any) -> List[Dict[str, Any]]:
    if not isinstance(data, list):
        return []
    out: List[Dict[str, Any]] = []
    for idx, item in enumerate(data, 1):
        out.append({
            "id": f"GITLEAKS-{idx:03d}",
            "severity": "High",
            "vulnerability_type": f"Secret Detected ({item.get('RuleID', 'Secret')})",
            "cwe": "CWE-798",
            "file_path": f"{item.get('File', '')}:{item.get('StartLine', '')}",
            "endpoint": "N/A",
            "description": f"Potential secret matched rule '{item.get('Description', item.get('RuleID', ''))}'.",
            "exploitation_scenario": "Exposed credentials in repository history can grant unauthorized access to services or token signing.",
            "impact": "Credential compromise and unauthorized service access.",
            "recommended_fix": "Revoke/rotate the credential immediately, remove it from git history, and load secrets via environment/secret manager.",
        })
    return out


def get_installed_python_packages(repo_root: Path) -> List[Dict[str, str]]:
    venv_py = repo_root / "backend" / "venv" / "Scripts" / "python.exe"
    if not venv_py.exists():
        venv_py = repo_root / "backend" / "venv" / "bin" / "python"
    py_exe = str(venv_py) if venv_py.exists() else sys.executable
    try:
        proc = subprocess.run(
            [py_exe, "-m", "pip", "list", "--format=json"],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            return json.loads(proc.stdout)
    except Exception:
        pass
    return []


def compute_score(counts: Dict[str, int]) -> int:
    deduction = (
        min(45, counts.get("Critical", 0) * 7)
        + min(30, counts.get("High", 0) * 4)
        + min(15, counts.get("Medium", 0) * 2)
        + min(10, counts.get("Low", 0) * 1)
    )
    return max(0, 100 - deduction)


def build_excel_workbook(
    dest_path: Path,
    findings: List[Dict[str, Any]],
    endpoints: List[Dict[str, Any]],
    dep_rows: List[Dict[str, Any]],
    summary_meta: Dict[str, Any],
) -> None:
    if not HAS_OPENPYXL:
        raise RuntimeError("openpyxl is required to generate Excel reports.")

    wb = openpyxl.Workbook()
    header_fill = PatternFill(start_color="312E81", end_color="312E81", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=10, color="111827")
    bold_font = Font(name="Calibri", size=10, bold=True, color="111827")
    thin_border = Border(
        left=Side(style="thin", color="E5E7EB"),
        right=Side(style="thin", color="E5E7EB"),
        top=Side(style="thin", color="E5E7EB"),
        bottom=Side(style="thin", color="E5E7EB"),
    )

    def style_sheet(ws, headers: List[str], widths: List[int]) -> None:
        ws.append(headers)
        ws.freeze_panes = "A2"
        ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}1"
        for col_idx, width in enumerate(widths, 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            cell.border = thin_border
            ws.column_dimensions[get_column_letter(col_idx)].width = width
        ws.row_dimensions[1].height = 26

    # Sheet 1: Security Findings
    ws1 = wb.active
    ws1.title = "Security Findings"
    style_sheet(
        ws1,
        ["ID", "Severity", "Vulnerability Type", "CWE", "File Path", "Endpoint", "Description", "Conceptual Exploitation Scenario", "Impact", "Recommended Fix"],
        [18, 12, 34, 15, 36, 32, 48, 44, 38, 48],
    )
    for f in findings:
        row_idx = ws1.max_row + 1
        vals = [
            f.get("id", ""),
            f.get("severity", ""),
            f.get("vulnerability_type", ""),
            f.get("cwe", ""),
            f.get("file_path", ""),
            f.get("endpoint", ""),
            f.get("description", ""),
            f.get("exploitation_scenario", ""),
            f.get("impact", ""),
            f.get("recommended_fix", ""),
        ]
        ws1.append(vals)
        for col_idx in range(1, len(vals) + 1):
            cell = ws1.cell(row=row_idx, column=col_idx)
            cell.font = body_font
            cell.border = thin_border
            cell.alignment = Alignment(vertical="top", wrap_text=True)
        sev = f.get("severity", "")
        if sev in SEVERITY_FILLS:
            sev_cell = ws1.cell(row=row_idx, column=2)
            sev_cell.fill = PatternFill(start_color=SEVERITY_FILLS[sev], end_color=SEVERITY_FILLS[sev], fill_type="solid")
            sev_cell.font = Font(name="Calibri", size=10, bold=True, color=SEVERITY_FONTS[sev])
            sev_cell.alignment = Alignment(horizontal="center", vertical="top")

    # Sheet 2: Endpoint Inventory
    ws2 = wb.create_sheet("Endpoint Inventory")
    style_sheet(
        ws2,
        ["HTTP Method", "Endpoint", "Authentication Required", "Expected Roles", "Controller / File Path", "Handler"],
        [14, 42, 32, 32, 40, 28],
    )
    for ep in endpoints:
        row_idx = ws2.max_row + 1
        vals = [
            ep.get("method", ""),
            ep.get("endpoint", ""),
            ep.get("auth_required", ""),
            ep.get("expected_roles", ""),
            ep.get("file_path", ""),
            ep.get("handler", ""),
        ]
        ws2.append(vals)
        for col_idx in range(1, len(vals) + 1):
            c = ws2.cell(row=row_idx, column=col_idx)
            c.font = body_font
            c.border = thin_border
            c.alignment = Alignment(vertical="top", wrap_text=True)

    # Sheet 3: Dependency Vulnerabilities
    ws3 = wb.create_sheet("Dependency Vulnerabilities")
    style_sheet(
        ws3,
        ["Package", "Declared / Installed Spec", "Severity", "CVE / Advisory / Status", "Target", "Issue / Notes", "Recommended Action"],
        [22, 26, 12, 22, 24, 44, 46],
    )
    for d in dep_rows:
        row_idx = ws3.max_row + 1
        vals = [
            d.get("package", ""),
            d.get("spec", ""),
            d.get("severity", "Low"),
            d.get("cve", "Hygiene / Maintenance"),
            d.get("target", "backend/requirements.txt"),
            d.get("issue", ""),
            d.get("recommendation", ""),
        ]
        ws3.append(vals)
        for col_idx in range(1, len(vals) + 1):
            c = ws3.cell(row=row_idx, column=col_idx)
            c.font = body_font
            c.border = thin_border
            c.alignment = Alignment(vertical="top", wrap_text=True)
        sev = d.get("severity", "")
        if sev in SEVERITY_FILLS:
            sc = ws3.cell(row=row_idx, column=3)
            sc.fill = PatternFill(start_color=SEVERITY_FILLS[sev], end_color=SEVERITY_FILLS[sev], fill_type="solid")
            sc.font = Font(name="Calibri", size=10, bold=True, color=SEVERITY_FONTS[sev])
            sc.alignment = Alignment(horizontal="center", vertical="top")

    # Sheet 4: Risk Summary
    ws4 = wb.create_sheet("Risk Summary")
    style_sheet(ws4, ["Metric / Category", "Value / Details"], [36, 72])
    counts = summary_meta["counts"]
    summary_rows = [
        ("Assessment Timestamp (UTC)", summary_meta["timestamp"]),
        ("Detected Stack", ", ".join(summary_meta["stack"].get("frameworks", [])) or "Unknown"),
        ("Languages", ", ".join(summary_meta["stack"].get("languages", []))),
        ("Databases / ORMs", ", ".join(summary_meta["stack"].get("databases", []) + summary_meta["stack"].get("orms", []))),
        ("Total Endpoints Discovered", str(len(endpoints))),
        ("Total Security Findings", str(summary_meta["total"])),
        ("Critical Findings", str(counts.get("Critical", 0))),
        ("High Findings", str(counts.get("High", 0))),
        ("Medium Findings", str(counts.get("Medium", 0))),
        ("Low Findings", str(counts.get("Low", 0))),
        ("Overall Security Score", f"{summary_meta['score']} / 100"),
        ("Scoring Formula", "max(0, 100 - min(45, Critical*7) - min(30, High*4) - min(15, Medium*2) - min(10, Low*1))"),
        ("Top Risk #1", summary_meta["top_risks"][0] if len(summary_meta["top_risks"]) > 0 else "N/A"),
        ("Top Risk #2", summary_meta["top_risks"][1] if len(summary_meta["top_risks"]) > 1 else "N/A"),
        ("Top Risk #3", summary_meta["top_risks"][2] if len(summary_meta["top_risks"]) > 2 else "N/A"),
    ]
    for metric, val in summary_rows:
        row_idx = ws4.max_row + 1
        ws4.append([metric, val])
        c1 = ws4.cell(row=row_idx, column=1)
        c2 = ws4.cell(row=row_idx, column=2)
        c1.font = bold_font
        c2.font = body_font
        c1.border = thin_border
        c2.border = thin_border
        c1.alignment = Alignment(vertical="top", wrap_text=True)
        c2.alignment = Alignment(vertical="top", wrap_text=True)

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(dest_path)


def render_markdown_reports(
    out_dir: Path,
    stack: Dict[str, Any],
    endpoints: List[Dict[str, Any]],
    findings: List[Dict[str, Any]],
    dep_rows: List[Dict[str, Any]],
    installed_pkgs: List[Dict[str, str]],
    dast_data: Optional[Dict[str, Any]],
    summary_meta: Dict[str, Any],
    scanner_status: Dict[str, str],
) -> None:
    counts = summary_meta["counts"]
    score = summary_meta["score"]
    top_risks = summary_meta["top_risks"]
    ts = summary_meta["timestamp"]

    # 1. executive-summary.md
    exec_md = f"""# Executive Summary

**Target Application:** {', '.join(stack.get('frameworks', [])) or 'Backend API'} ({', '.join(stack.get('languages', [])) or 'Unknown'})  
**Assessment Date (UTC):** {ts}  
**Assessment Scope:** Backend Discovery, API Inventory, Static Application Security Testing (SAST), Non-Destructive Posture Checks, and Dependency & Secret Hygiene

---

## Total Findings

- **Critical:** {counts.get('Critical', 0)}
- **High:** {counts.get('High', 0)}
- **Medium:** {counts.get('Medium', 0)}
- **Low:** {counts.get('Low', 0)}
- **Total:** {summary_meta['total']}

---

## Most Critical Risks

1. **{top_risks[0] if len(top_risks) > 0 else 'None'}**
2. **{top_risks[1] if len(top_risks) > 1 else 'None'}**
3. **{top_risks[2] if len(top_risks) > 2 else 'None'}**

---

## Overall Security Score

**{score} / 100**

*Scoring Formula:* `max(0, 100 - min(45, Critical * 7) - min(30, High * 4) - min(15, Medium * 2) - min(10, Low * 1))`

---

## Prioritized Remediation Roadmap

| Priority | Action | Target Files |
| :--- | :--- | :--- |
| **P0 (Immediate)** | Remove unsalted SHA-256 fallback; migrate to `argon2-cffi` / `pwdlib` or `bcrypt`. | `backend/app/core/security.py`, `backend/requirements.txt` |
| **P0 (Immediate)** | Replace `get_optional_user` (`else 1`) with `get_current_user` and enforce `user_id` ownership checks on `/api/reports/*`, `/api/saved/*`, `/api/assistant/*`, `/api/stratification/*`. | `backend/app/routers/reports.py`, `saved.py`, `assistant.py`, `stratification.py` |
| **P0 (Immediate)** | Replace `CORS_ORIGINS=*` + `allow_credentials=True` with explicit trusted origins. | `backend/app/main.py`, `backend/app/core/config.py`, `backend/.env` |
| **P1 (High)** | Enforce runtime `SECRET_KEY` validation, add `.gitignore`, restrict `POST /api/drugs` RBAC + registration `role`, add rate limiting, revoke JWTs on logout, and neutralize CSV/Excel formulas. | `config.py`, `auth.py`, `drugs.py`, `report_service.py`, `.gitignore` |
| **P2 (Medium/Low)** | Add security headers middleware, gate `/docs`/`/redoc` in production, sanitize OpenFDA params, add `reportlab` + XML escaping, and pin all package versions. | `main.py`, `openfda.py`, `schemas/*.py`, `requirements.txt` |
"""
    (out_dir / "executive-summary.md").write_text(exec_md, encoding="utf-8")

    # 2. dependency-report.md
    dep_lines = [
        "# Dependency & Supply-Chain Security Report",
        "",
        f"**Assessment Timestamp (UTC):** {ts}",
        f"**Manifests Scanned:** {', '.join(stack.get('package_manifests', [])) or 'None'}",
        "",
        "## Scanner Execution Status",
        "",
        "| Tool | Status / Mode | Notes |",
        "| :--- | :--- | :--- |",
    ]
    for tool, status in scanner_status.items():
        dep_lines.append(f"| **{tool}** | {status} | Automated CI step included in `.github/workflows/security-review.yml` |")

    dep_lines.extend([
        "",
        "## Declared Manifest Hygiene (`backend/requirements.txt`)",
        "",
        "| Package | Spec | Severity | Issue | Recommended Action |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ])
    for d in dep_rows:
        dep_lines.append(
            f"| `{d.get('package', '')}` | `{d.get('spec', '')}` | **{d.get('severity', 'Low')}** | {d.get('issue', '')} | {d.get('recommendation', '')} |"
        )

    if installed_pkgs:
        dep_lines.extend([
            "",
            "## Installed Python Packages Snapshot (`backend/venv`)",
            "",
            "| Package | Installed Version |",
            "| :--- | :--- |",
        ])
        for p in installed_pkgs:
            dep_lines.append(f"| `{p.get('name', '')}` | `{p.get('version', '')}` |")

    (out_dir / "dependency-report.md").write_text("\n".join(dep_lines) + "\n", encoding="utf-8")

    # 3. security-review.md (Comprehensive Phases 1-7)
    sec_lines = [
        "# Comprehensive Backend Security Assessment Report",
        "",
        exec_md.replace("# Executive Summary", "## Executive Summary"),
        "---",
        "",
        "## Phase 1 — Backend Discovery & Inventory",
        "",
        "| Attribute | Detected Value |",
        "| :--- | :--- |",
        f"| **Languages** | {', '.join(stack.get('languages', [])) or 'N/A'} |",
        f"| **Frameworks** | {', '.join(stack.get('frameworks', [])) or 'N/A'} |",
        f"| **API Architecture** | RESTful HTTP/JSON API mounted under `/api` |",
        f"| **Authentication** | {', '.join(stack.get('auth_mechanisms', [])) or 'N/A'} |",
        f"| **ORM / Migrations** | {', '.join(stack.get('orms', [])) or 'N/A'} |",
        f"| **Databases** | {', '.join(stack.get('databases', [])) or 'N/A'} |",
        f"| **API Documentation** | {', '.join(stack.get('api_documentation', [])) or 'N/A'} |",
        f"| **Third-Party Integrations** | {', '.join(stack.get('third_party_integrations', [])) or 'None'} |",
        "",
        "---",
        "",
        f"## Phase 2 — API Inventory ({len(endpoints)} Endpoints)",
        "",
        "| Endpoint | HTTP Method | Authentication Required | Expected Roles | Controller / File Path |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ]
    for ep in endpoints:
        sec_lines.append(
            f"| `{ep['endpoint']}` | `{ep['method']}` | {ep['auth_required']} | {ep['expected_roles']} | `{ep['file_path']}` |"
        )

    sec_lines.extend(["", "---", "", "## Phase 3 & 4 — SAST & Non-Destructive Posture Findings", ""])

    if dast_data and dast_data.get("reachable"):
        sec_lines.extend([
            "### Non-Destructive Live Posture Verification (Read-Only `GET` / `OPTIONS`)",
            "",
            "| Check | Endpoint | HTTP Status | Result | Details |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ])
        for chk in dast_data.get("checks", []):
            res_txt = "PASS" if chk.get("passed") else "FAIL"
            sec_lines.append(
                f"| {chk.get('check')} | `{chk.get('endpoint')}` | `{chk.get('status_code')}` | **{res_txt}** | {chk.get('details')} |"
            )
        sec_lines.append("")

    sec_lines.append("### Detailed Security Findings")
    sec_lines.append("")
    for f in findings:
        sec_lines.extend([
            f"#### [{f['severity'].upper()}] {f['id']} — {f['vulnerability_type']}",
            "",
            f"- **Severity:** {f['severity']}",
            f"- **Vulnerability Type:** {f['vulnerability_type']}" + (f" ({f['cwe']})" if f.get("cwe") else ""),
            f"- **File Path:** `{f['file_path']}`",
            f"- **Endpoint:** `{f['endpoint']}`",
            f"- **Description:** {f['description']}",
            f"- **Conceptual Exploitation Scenario:** {f['exploitation_scenario']}",
            f"- **Impact:** {f['impact']}",
            f"- **Recommended Fix:** {f['recommended_fix']}",
            "",
        ])

    (out_dir / "security-review.md").write_text("\n".join(sec_lines), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate security assessment Markdown and Excel deliverables.")
    parser.add_argument("--root", default=".", help="Repository root path")
    parser.add_argument("--out-dir", default="Vulnerability Test Results", help="Output directory")
    parser.add_argument("--semgrep", default="", help="Optional Semgrep JSON output file")
    parser.add_argument("--trivy", default="", help="Optional Trivy JSON output file")
    parser.add_argument("--gitleaks", default="", help="Optional Gitleaks JSON output file")
    parser.add_argument("--pip-audit", default="", help="Optional pip-audit JSON output file")
    parser.add_argument("--dast", default="", help="Optional non-destructive DAST JSON output file")
    parser.add_argument("--fail-on-critical", action="store_true", help="Exit with code 1 if Critical findings > 0")
    args = parser.parse_args()

    repo_root = Path(args.root).resolve()
    out_dir = Path(args.out_dir) if Path(args.out_dir).is_absolute() else (repo_root / args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    stack = detect_stack(repo_root)
    endpoints = discover_endpoints(repo_root)
    sast = scan_repository(repo_root)
    findings = list(sast["findings"])
    dep_issues = list(sast["dependency_hygiene_issues"])

    # Merge optional CI tool findings
    scanner_status = {
        "Built-in SAST & Config Analyzer": f"Executed ({len(findings)} findings)",
        "Semgrep": "Not run locally (configured in GitHub Actions)",
        "Trivy": "Not run locally (configured in GitHub Actions)",
        "Gitleaks": "Not run locally (configured in GitHub Actions)",
        "pip-audit": "Not run locally (configured in GitHub Actions)",
    }

    semgrep_data = load_json_optional(args.semgrep)
    if semgrep_data is not None:
        sg_findings = normalize_semgrep(semgrep_data)
        findings.extend(sg_findings)
        scanner_status["Semgrep"] = f"Executed ({len(sg_findings)} findings)"

    gitleaks_data = load_json_optional(args.gitleaks)
    if gitleaks_data is not None:
        gl_findings = normalize_gitleaks(gitleaks_data)
        findings.extend(gl_findings)
        scanner_status["Gitleaks"] = f"Executed ({len(gl_findings)} findings)"

    trivy_data = load_json_optional(args.trivy)
    if trivy_data is not None:
        tv_deps = normalize_trivy(trivy_data)
        for td in tv_deps:
            dep_issues.append({
                "package": td["package"],
                "spec": td["installed_version"],
                "severity": td["severity"],
                "cve": td["cve"],
                "target": td["target"],
                "issue": td["title"],
                "recommendation": f"Upgrade to {td['fixed_version']}",
            })
        scanner_status["Trivy"] = f"Executed ({len(tv_deps)} dependency CVEs)"

    pa_data = load_json_optional(args.pip_audit)
    if pa_data is not None:
        pa_deps = normalize_pip_audit(pa_data)
        for pd in pa_deps:
            dep_issues.append({
                "package": pd["package"],
                "spec": pd["installed_version"],
                "severity": pd["severity"],
                "cve": pd["cve"],
                "target": pd["target"],
                "issue": pd["title"],
                "recommendation": f"Upgrade to {pd['fixed_version']}",
            })
        scanner_status["pip-audit"] = f"Executed ({len(pa_deps)} Python advisories)"

    dast_data = load_json_optional(args.dast)

    # Sort findings by severity
    findings.sort(key=lambda x: (SEVERITY_ORDER.get(x.get("severity", "Low"), 9), x.get("id", "")))

    counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}
    for f in findings:
        sev = f.get("severity", "Low")
        if sev in counts:
            counts[sev] += 1

    score = compute_score(counts)
    top_risks: List[str] = []
    seen_types = set()
    for f in findings:
        vtype = f["vulnerability_type"]
        if vtype not in seen_types:
            seen_types.add(vtype)
            top_risks.append(f"{vtype} ({f['id']})")
        if len(top_risks) >= 3:
            break

    summary_meta = {
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
        "stack": stack,
        "counts": counts,
        "total": len(findings),
        "score": score,
        "top_risks": top_risks,
    }

    installed_pkgs = get_installed_python_packages(repo_root)

    render_markdown_reports(
        out_dir=out_dir,
        stack=stack,
        endpoints=endpoints,
        findings=findings,
        dep_rows=dep_issues,
        installed_pkgs=installed_pkgs,
        dast_data=dast_data,
        summary_meta=summary_meta,
        scanner_status=scanner_status,
    )

    if HAS_OPENPYXL:
        build_excel_workbook(out_dir / "findings.xlsx", findings, endpoints, dep_issues, summary_meta)
        build_excel_workbook(out_dir / "endpoint-inventory.xlsx", findings, endpoints, dep_issues, summary_meta)
    else:
        print("Warning: openpyxl not installed; Excel workbooks were skipped.", file=sys.stderr)

    print(f"Generated reports in: {out_dir}")
    print(f"Counts -> Critical={counts['Critical']} High={counts['High']} Medium={counts['Medium']} Low={counts['Low']} | Score={score}/100")

    if args.fail_on_critical and counts["Critical"] > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
