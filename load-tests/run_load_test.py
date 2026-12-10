#!/usr/bin/env python3
"""
PharmaOS Baseline / Load Test Runner (Python Async)
Simulates 100 concurrent virtual users running continuously for 1 minute (configurable),
computes Requests/sec (RPS) and Min/Avg/P50/P95/Max response times, and exports
a formatted Excel report to load-tests/reports/load-test-report.xlsx.
"""

import argparse
import asyncio
import json
import math
import random
import statistics
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import httpx
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ENDPOINTS = [
    ("GET", "/health", "Health Check"),
    ("GET", "/api/drugs?limit=20", "List Drugs"),
    ("GET", "/api/trials?limit=20", "List Clinical Trials"),
    ("GET", "/api/biomarkers", "List Biomarkers"),
    ("GET", "/api/regulatory?limit=20", "List Regulatory Records"),
    ("GET", "/api/analytics/overview", "Analytics Overview"),
    ("GET", "/api/analytics/trial-phases", "Trial Phase Distribution"),
]


def percentile(sorted_vals: List[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = (len(sorted_vals) - 1) * (p / 100.0)
    lo = math.floor(idx)
    hi = math.ceil(idx)
    if lo == hi:
        return sorted_vals[int(idx)]
    return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (idx - lo)


async def virtual_user(
    vu_id: int,
    client: httpx.AsyncClient,
    base_url: str,
    end_time: float,
    think_time: float,
    records: List[Dict[str, Any]],
) -> None:
    rng = random.Random(vu_id * 9973)
    while time.perf_counter() < end_time:
        method, path, name = ENDPOINTS[rng.randrange(len(ENDPOINTS))]
        t0 = time.perf_counter()
        status_code = 0
        ok = False
        err = ""
        try:
            resp = await client.request(method, f"{base_url}{path}")
            status_code = resp.status_code
            ok = 200 <= status_code < 400
        except Exception as exc:
            err = type(exc).__name__
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        records.append({
            "endpoint": path,
            "name": name,
            "method": method,
            "status": status_code,
            "ok": ok,
            "latency_ms": elapsed_ms,
            "error": err,
        })
        if think_time > 0:
            await asyncio.sleep(think_time)


async def run_load_test(base_url: str, vus: int, duration_sec: int, think_time: float) -> Dict[str, Any]:
    records: List[Dict[str, Any]] = []
    limits = httpx.Limits(max_connections=vus + 20, max_keepalive_connections=vus)
    timeout = httpx.Timeout(10.0)

    started_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    t_start = time.perf_counter()
    end_time = t_start + duration_sec

    async with httpx.AsyncClient(limits=limits, timeout=timeout) as client:
        tasks = [
            asyncio.create_task(virtual_user(i + 1, client, base_url.rstrip("/"), end_time, think_time, records))
            for i in range(vus)
        ]
        await asyncio.gather(*tasks)

    actual_duration = max(0.001, time.perf_counter() - t_start)
    latencies = sorted(r["latency_ms"] for r in records)
    total_reqs = len(records)
    success_reqs = sum(1 for r in records if r["ok"])
    failed_reqs = total_reqs - success_reqs
    rps = total_reqs / actual_duration

    overall = {
        "started_at": started_at,
        "target_url": base_url,
        "virtual_users": vus,
        "duration_seconds": round(actual_duration, 2),
        "total_requests": total_reqs,
        "successful_requests": success_reqs,
        "failed_requests": failed_reqs,
        "error_rate_pct": round((failed_reqs / total_reqs) * 100.0, 2) if total_reqs else 0.0,
        "rps": round(rps, 2),
        "min_ms": round(latencies[0], 2) if latencies else 0.0,
        "avg_ms": round(statistics.mean(latencies), 2) if latencies else 0.0,
        "p50_ms": round(percentile(latencies, 50), 2),
        "p95_ms": round(percentile(latencies, 95), 2),
        "p99_ms": round(percentile(latencies, 99), 2),
        "max_ms": round(latencies[-1], 2) if latencies else 0.0,
    }

    by_ep: Dict[str, List[Dict[str, Any]]] = {}
    for r in records:
        by_ep.setdefault(r["endpoint"], []).append(r)

    per_endpoint: List[Dict[str, Any]] = []
    for method, path, name in ENDPOINTS:
        ep_recs = by_ep.get(path, [])
        ep_lat = sorted(r["latency_ms"] for r in ep_recs)
        ep_ok = sum(1 for r in ep_recs if r["ok"])
        ep_fail = len(ep_recs) - ep_ok
        per_endpoint.append({
            "method": method,
            "endpoint": path,
            "name": name,
            "requests": len(ep_recs),
            "rps": round(len(ep_recs) / actual_duration, 2),
            "success": ep_ok,
            "failed": ep_fail,
            "error_rate_pct": round((ep_fail / len(ep_recs)) * 100.0, 2) if ep_recs else 0.0,
            "min_ms": round(ep_lat[0], 2) if ep_lat else 0.0,
            "avg_ms": round(statistics.mean(ep_lat), 2) if ep_lat else 0.0,
            "p95_ms": round(percentile(ep_lat, 95), 2),
            "max_ms": round(ep_lat[-1], 2) if ep_lat else 0.0,
            "status": "PASS" if (ep_fail == 0 and percentile(ep_lat, 95) < 1500) else "WARN",
        })

    return {"overall": overall, "per_endpoint": per_endpoint}


def write_excel_report(data: Dict[str, Any], out_path: Path) -> None:
    wb = openpyxl.Workbook()
    header_fill = PatternFill(start_color="312E81", end_color="312E81", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=10, color="111827")
    bold_font = Font(name="Calibri", size=10, bold=True, color="111827")
    pass_fill = PatternFill(start_color="DCFCE7", end_color="DCFCE7", fill_type="solid")
    warn_fill = PatternFill(start_color="FEF9C3", end_color="FEF9C3", fill_type="solid")
    thin = Border(
        left=Side(style="thin", color="E5E7EB"),
        right=Side(style="thin", color="E5E7EB"),
        top=Side(style="thin", color="E5E7EB"),
        bottom=Side(style="thin", color="E5E7EB"),
    )

    def setup(ws, headers, widths):
        ws.append(headers)
        ws.freeze_panes = "A2"
        ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}1"
        for idx, w in enumerate(widths, 1):
            c = ws.cell(row=1, column=idx)
            c.fill = header_fill
            c.font = header_font
            c.alignment = Alignment(horizontal="center", vertical="center")
            c.border = thin
            ws.column_dimensions[get_column_letter(idx)].width = w
        ws.row_dimensions[1].height = 24

    # Sheet 1: Load Test Summary
    ws1 = wb.active
    ws1.title = "Load Test Summary"
    setup(ws1, ["Metric", "Measured Value", "Notes / Threshold"], [32, 26, 48])
    ov = data["overall"]
    rows = [
        ("Test Type", "Baseline / Load Test", "Normal expected concurrent user traffic"),
        ("Timestamp (UTC)", ov["started_at"], "Execution start time"),
        ("Target API Base URL", ov["target_url"], "FastAPI Backend"),
        ("Virtual Users (Concurrent)", ov["virtual_users"], "Target: 100 concurrent VUs"),
        ("Test Duration (seconds)", ov["duration_seconds"], "Target: 60s continuous"),
        ("Total Requests Sent", ov["total_requests"], "Total HTTP requests completed"),
        ("Successful Requests (2xx/3xx)", ov["successful_requests"], "Valid responses"),
        ("Failed Requests", ov["failed_requests"], "Threshold: < 5% error rate"),
        ("Error Rate (%)", f"{ov['error_rate_pct']}%", "Threshold: < 5.0%"),
        ("Throughput (Requests / sec)", f"{ov['rps']} req/sec", "Sustained RPS across all VUs"),
        ("Min Response Time (ms)", f"{ov['min_ms']} ms", "Fastest response"),
        ("Average Response Time (ms)", f"{ov['avg_ms']} ms", "Mean latency (Threshold: < 500ms)"),
        ("Median / P50 Latency (ms)", f"{ov['p50_ms']} ms", "50th percentile response time"),
        ("P95 Latency (ms)", f"{ov['p95_ms']} ms", "95th percentile (Threshold: < 1500ms)"),
        ("P99 Latency (ms)", f"{ov['p99_ms']} ms", "99th percentile response time"),
        ("Max Response Time (ms)", f"{ov['max_ms']} ms", "Slowest observed response"),
    ]
    for metric, val, note in rows:
        r_idx = ws1.max_row + 1
        ws1.append([metric, val, note])
        for c_idx in range(1, 4):
            cell = ws1.cell(row=r_idx, column=c_idx)
            cell.font = bold_font if c_idx == 1 else body_font
            cell.border = thin
            cell.alignment = Alignment(vertical="center")

    # Sheet 2: Endpoint Breakdown
    ws2 = wb.create_sheet("Endpoint Metrics")
    setup(
        ws2,
        ["Method", "Endpoint", "Description", "Requests", "RPS", "Success", "Failed", "Error %", "Min (ms)", "Avg (ms)", "P95 (ms)", "Max (ms)", "Status"],
        [10, 28, 26, 12, 12, 12, 10, 10, 12, 12, 12, 12, 10],
    )
    for ep in data["per_endpoint"]:
        r_idx = ws2.max_row + 1
        ws2.append([
            ep["method"], ep["endpoint"], ep["name"], ep["requests"], ep["rps"],
            ep["success"], ep["failed"], ep["error_rate_pct"], ep["min_ms"],
            ep["avg_ms"], ep["p95_ms"], ep["max_ms"], ep["status"]
        ])
        for c_idx in range(1, 14):
            cell = ws2.cell(row=r_idx, column=c_idx)
            cell.font = body_font
            cell.border = thin
            cell.alignment = Alignment(horizontal="center" if c_idx not in {2, 3} else "left")
        st_cell = ws2.cell(row=r_idx, column=13)
        st_cell.fill = pass_fill if ep["status"] == "PASS" else warn_fill
        st_cell.font = bold_font

    out_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out_path)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run PharmaOS 100-VU Baseline Load Test.")
    parser.add_argument("--url", default="http://127.0.0.1:8000", help="Backend API base URL")
    parser.add_argument("--vus", type=int, default=100, help="Concurrent virtual users")
    parser.add_argument("--duration", type=int, default=60, help="Duration in seconds")
    parser.add_argument("--think-time", type=float, default=0.1, help="Pause between VU requests in seconds")
    parser.add_argument("--out", default="load-tests/reports/load-test-report.xlsx", help="Output Excel path")
    parser.add_argument("--json-out", default="load-tests/reports/load-test-summary.json", help="Output JSON path")
    args = parser.parse_args()

    result = asyncio.run(run_load_test(args.url, args.vus, args.duration, args.think_time))
    write_excel_report(result, Path(args.out))
    json_path = Path(args.json_out)
    json_path.parent.mkdir(parents=True, exist_ok=True)
    json_path.write_text(json.dumps(result, indent=2), encoding="utf-8")

    ov = result["overall"]
    print(f"Baseline Load Test Complete: {ov['virtual_users']} VUs x {ov['duration_seconds']}s")
    print(f"Total Requests: {ov['total_requests']} | RPS: {ov['rps']} req/sec | Error Rate: {ov['error_rate_pct']}%")
    print(f"Response Time -> Min: {ov['min_ms']}ms | Avg: {ov['avg_ms']}ms | P95: {ov['p95_ms']}ms | Max: {ov['max_ms']}ms")
    print(f"Excel Report: {args.out}")


if __name__ == "__main__":
    main()

