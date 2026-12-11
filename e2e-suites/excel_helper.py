#!/usr/bin/env python3
"""Shared Excel formatting helper for PharmaOS 300-case E2E test suites."""

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


def write_suite_excel(
    out_path: Path,
    suite_title: str,
    detail_sheet_name: str,
    cases: List[Dict[str, Any]],
    extra_summary_rows: List[tuple] = None,
) -> None:
    wb = openpyxl.Workbook()
    header_fill = PatternFill(start_color="294B3A", end_color="294B3A", fill_type="solid")
    sub_fill = PatternFill(start_color="DDEDE0", end_color="DDEDE0", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=10, color="25382C")
    bold_font = Font(name="Calibri", size=10, bold=True, color="25382C")
    pass_fill = PatternFill(start_color="E6F3EA", end_color="E6F3EA", fill_type="solid")
    pass_font = Font(name="Calibri", size=10, bold=True, color="294B3A")
    fail_fill = PatternFill(start_color="FBEAEA", end_color="FBEAEA", fill_type="solid")
    fail_font = Font(name="Calibri", size=10, bold=True, color="C65D5D")
    thin = Border(
        left=Side(style="thin", color="DFE8DE"),
        right=Side(style="thin", color="DFE8DE"),
        top=Side(style="thin", color="DFE8DE"),
        bottom=Side(style="thin", color="DFE8DE"),
    )

    passed = sum(1 for c in cases if c["status"] == "PASS")
    failed = sum(1 for c in cases if c["status"] == "FAIL")
    total = len(cases)
    rate = f"{(passed / total * 100):.2f}%" if total else "0.00%"

    def style_header(ws, row_num: int, cols: int, widths: List[int] = None):
        for col_idx in range(1, cols + 1):
            c = ws.cell(row=row_num, column=col_idx)
            c.fill = header_fill
            c.font = header_font
            c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            c.border = thin
            if widths:
                ws.column_dimensions[get_column_letter(col_idx)].width = widths[col_idx - 1]
        ws.row_dimensions[row_num].height = 24

    # Sheet 1: Test Summary
    ws1 = wb.active
    ws1.title = "Test Summary"
    ws1.append(["Metric / Module", "Value / Passed", "Failed", "Total Cases", "Pass Rate %"])
    style_header(ws1, 1, 5, [36, 30, 12, 14, 14])

    summary_rows = [
        ("Test Suite", suite_title, "", "", ""),
        ("Execution Timestamp (UTC)", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"), "", "", ""),
        ("Total Test Cases", total, "", "", ""),
        ("Passed", passed, "", "", rate),
        ("Failed", failed, "", "", ""),
    ]
    if extra_summary_rows:
        summary_rows.extend(extra_summary_rows)

    for row in summary_rows:
        r_idx = ws1.max_row + 1
        ws1.append(list(row))
        for c_idx in range(1, 6):
            cell = ws1.cell(row=r_idx, column=c_idx)
            cell.font = bold_font if c_idx == 1 else body_font
            cell.border = thin

    ws1.append([])
    mod_hdr_row = ws1.max_row + 1
    ws1.append(["Module Breakdown", "Passed", "Failed", "Total Cases", "Pass Rate %"])
    style_header(ws1, mod_hdr_row, 5)

    by_mod: Dict[str, Dict[str, int]] = {}
    for c in cases:
        m = c["module"]
        by_mod.setdefault(m, {"pass": 0, "fail": 0, "total": 0})
        by_mod[m]["total"] += 1
        if c["status"] == "PASS":
            by_mod[m]["pass"] += 1
        else:
            by_mod[m]["fail"] += 1

    for mod, st in by_mod.items():
        r_idx = ws1.max_row + 1
        ws1.append([mod, st["pass"], st["fail"], st["total"], f"{(st['pass']/st['total']*100):.1f}%"])
        for c_idx in range(1, 6):
            cell = ws1.cell(row=r_idx, column=c_idx)
            cell.font = body_font
            cell.border = thin

    # Sheet 2: Detailed 300 Test Cases
    ws2 = wb.create_sheet(detail_sheet_name[:31])
    headers = ["Test ID", "Module", "Target / Endpoint", "Priority", "Test Case Title", "Input / Steps", "Expected Result", "Actual Result", "Status", "Duration (ms)"]
    widths = [12, 26, 30, 11, 34, 42, 42, 42, 11, 14]
    ws2.append(headers)
    style_header(ws2, 1, len(headers), widths)
    ws2.freeze_panes = "A2"
    ws2.auto_filter.ref = f"A1:{get_column_letter(len(headers))}1"

    for c in cases:
        r_idx = ws2.max_row + 1
        ws2.append([
            c["id"], c["module"], c["target"], c["priority"], c["title"],
            c["steps"], c["expected"], c["actual"], c["status"], c["duration_ms"],
        ])
        for c_idx in range(1, len(headers) + 1):
            cell = ws2.cell(row=r_idx, column=c_idx)
            cell.font = body_font
            cell.border = thin
            cell.alignment = Alignment(vertical="top", wrap_text=True)
        st_cell = ws2.cell(row=r_idx, column=9)
        st_cell.alignment = Alignment(horizontal="center", vertical="top")
        if c["status"] == "PASS":
            st_cell.fill = pass_fill
            st_cell.font = pass_font
        else:
            st_cell.fill = fail_fill
            st_cell.font = fail_font

    out_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out_path)
    print(f"Generated {out_path} ({total} cases: {passed} passed, {failed} failed)")
