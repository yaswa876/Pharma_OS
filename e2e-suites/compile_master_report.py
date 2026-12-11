#!/usr/bin/env python3
"""
Compile Master E2E Excel Report (full-e2e-report.xlsx)
Combines all 6 individual 300-case Excel reports into a single master workbook:
  Sheet 1: Master Summary (All 6 Suites — 1,800+ Test Cases)
  Sheet 2: Selenium Web (300+)
  Sheet 3: Appium Android (300+)
  Sheet 4: Unit Tests API (300)
  Sheet 5: Validation Tests (300)
  Sheet 6: Deployment Status (300)
  Sheet 7: Load Performance (300)
"""

from datetime import datetime, timezone
from pathlib import Path
from typing import List, Tuple
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

REPO_ROOT = Path(__file__).resolve().parent.parent

SUITES: List[Tuple[str, str, Path]] = [
    ("Selenium — Website Tests", "Selenium Web (300+)", REPO_ROOT / "selenium-tests" / "reports" / "selenium-test-report.xlsx"),
    ("Appium — Android Tests", "Appium Android (300+)", REPO_ROOT / "appium-tests" / "reports" / "appium-test-report.xlsx"),
    ("Unit Tests — API", "Unit Tests API (300)", REPO_ROOT / "e2e-suites" / "reports" / "unit-test-report.xlsx"),
    ("Validation Tests", "Validation Tests (300)", REPO_ROOT / "e2e-suites" / "reports" / "validation-test-report.xlsx"),
    ("Deployment Status", "Deployment Status (300)", REPO_ROOT / "e2e-suites" / "reports" / "deployment-test-report.xlsx"),
    ("Load Testing — Performance", "Load Performance (300)", REPO_ROOT / "e2e-suites" / "reports" / "load-test-report.xlsx"),
]


def compile_master(out_path: Path) -> None:
    master = openpyxl.Workbook()
    header_fill = PatternFill(start_color="294B3A", end_color="294B3A", fill_type="solid")
    total_fill = PatternFill(start_color="DDEDE0", end_color="DDEDE0", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=10, color="25382C")
    bold_font = Font(name="Calibri", size=10, bold=True, color="25382C")
    pass_fill = PatternFill(start_color="E6F3EA", end_color="E6F3EA", fill_type="solid")
    fail_fill = PatternFill(start_color="FBEAEA", end_color="FBEAEA", fill_type="solid")
    thin = Border(
        left=Side(style="thin", color="DFE8DE"),
        right=Side(style="thin", color="DFE8DE"),
        top=Side(style="thin", color="DFE8DE"),
        bottom=Side(style="thin", color="DFE8DE"),
    )

    ws_sum = master.active
    ws_sum.title = "Master Summary"
    ws_sum.append(["Suite Name", "Sheet Name", "Total Cases", "Passed", "Failed", "Pass Rate %", "Source Workbook"])
    for idx, w in enumerate([32, 26, 14, 12, 12, 14, 34], 1):
        c = ws_sum.cell(row=1, column=idx)
        c.fill = header_fill
        c.font = header_font
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = thin
        ws_sum.column_dimensions[get_column_letter(idx)].width = w
    ws_sum.row_dimensions[1].height = 24

    grand_total = 0
    grand_pass = 0
    grand_fail = 0

    for suite_name, sheet_title, src_path in SUITES:
        if not src_path.exists():
            ws_sum.append([suite_name, sheet_title, 0, 0, 0, "0.00%", f"MISSING: {src_path.name}"])
            continue

        src_wb = openpyxl.load_workbook(src_path, data_only=True)
        # Detail sheet is always the 2nd sheet in our reports
        detail_ws = src_wb.worksheets[1] if len(src_wb.worksheets) > 1 else src_wb.active

        dst_ws = master.create_sheet(sheet_title[:31])
        rows = list(detail_ws.iter_rows(values_only=True))
        if not rows:
            src_wb.close()
            continue

        headers = list(rows[0])
        dst_ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            c = dst_ws.cell(row=1, column=col_idx)
            c.fill = header_fill
            c.font = header_font
            c.alignment = Alignment(horizontal="center", vertical="center")
            c.border = thin
            dst_ws.column_dimensions[get_column_letter(col_idx)].width = 24 if col_idx > 1 else 12
        dst_ws.freeze_panes = "A2"
        dst_ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}1"

        status_col_idx = None
        for i, h in enumerate(headers):
            if str(h or "").strip().lower() == "status":
                status_col_idx = i
                break

        s_total = 0
        s_pass = 0
        s_fail = 0
        for row_vals in rows[1:]:
            if not any(row_vals):
                continue
            s_total += 1
            r_idx = dst_ws.max_row + 1
            dst_ws.append(list(row_vals))
            for col_idx in range(1, len(headers) + 1):
                cell = dst_ws.cell(row=r_idx, column=col_idx)
                cell.font = body_font
                cell.border = thin
                cell.alignment = Alignment(vertical="top", wrap_text=True)
            if status_col_idx is not None:
                st = str(row_vals[status_col_idx] or "").upper()
                st_cell = dst_ws.cell(row=r_idx, column=status_col_idx + 1)
                st_cell.alignment = Alignment(horizontal="center", vertical="top")
                if st == "PASS":
                    s_pass += 1
                    st_cell.fill = pass_fill
                    st_cell.font = bold_font
                elif st == "FAIL":
                    s_fail += 1
                    st_cell.fill = fail_fill
                    st_cell.font = bold_font

        src_wb.close()
        grand_total += s_total
        grand_pass += s_pass
        grand_fail += s_fail
        rate = f"{(s_pass / s_total * 100):.2f}%" if s_total else "0.00%"
        r_idx = ws_sum.max_row + 1
        ws_sum.append([suite_name, sheet_title, s_total, s_pass, s_fail, rate, src_path.name])
        for c_idx in range(1, 8):
            cell = ws_sum.cell(row=r_idx, column=c_idx)
            cell.font = body_font
            cell.border = thin

    # Grand total row
    g_rate = f"{(grand_pass / grand_total * 100):.2f}%" if grand_total else "0.00%"
    t_row = ws_sum.max_row + 1
    ws_sum.append(["TOTAL (ALL 6 SUITES)", "6 Separate Sheets", grand_total, grand_pass, grand_fail, g_rate, datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")])
    for c_idx in range(1, 8):
        cell = ws_sum.cell(row=t_row, column=c_idx)
        cell.fill = total_fill
        cell.font = bold_font
        cell.border = thin

    out_path.parent.mkdir(parents=True, exist_ok=True)
    master.save(out_path)
    print(f"Master report compiled: {out_path} ({grand_total} total cases across 6 sheets: {grand_pass} passed, {grand_fail} failed)")


if __name__ == "__main__":
    compile_master(REPO_ROOT / "e2e-suites" / "reports" / "full-e2e-report.xlsx")
