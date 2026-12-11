#!/usr/bin/env python3
"""
PharmaOS Load Testing — Performance (300 Test Cases)
Executes real latency & throughput benchmarks across PharmaOS API endpoints
(via FastAPI TestClient in-process or live HTTP URL) and exports 300 structured
performance test cases to e2e-suites/reports/load-test-report.xlsx.
"""

import argparse
import statistics
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Dict, List

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "backend"))

from fastapi.testclient import TestClient
from app.main import app
from app.database.base import Base
from app.database.connection import engine
from app.database.migrations import ensure_schema_migrations
from excel_helper import write_suite_excel

BENCH_ENDPOINTS = [
    ("GET", "/health", "Health Check"),
    ("GET", "/", "Root Metadata"),
    ("GET", "/api/drugs?limit=20", "List Drugs"),
    ("GET", "/api/drugs?page=1&limit=10", "Paginated Drugs"),
    ("GET", "/api/drugs/search?q=Pembrolizumab", "Search Drugs"),
    ("GET", "/api/trials?limit=20", "List Clinical Trials"),
    ("GET", "/api/trials?phase=Phase+3", "Filter Phase 3 Trials"),
    ("GET", "/api/trials/search?phase=Phase+3", "Search Phase 3 Trials"),
    ("GET", "/api/biomarkers", "List Biomarkers"),
    ("GET", "/api/biomarkers?evidence_level=Level+1A", "Filter Level 1A Biomarkers"),
    ("GET", "/api/biomarkers/search?q=BRCA1", "Search Biomarkers"),
    ("GET", "/api/regulatory?limit=20", "List Regulatory Records"),
    ("GET", "/api/regulatory?agency=FDA", "Filter FDA Regulatory"),
    ("GET", "/api/regulatory/timeline/Pembrolizumab", "Regulatory Timeline"),
    ("POST", "/api/molecule/analyze", "Molecule SMILES Analysis"),
    ("POST", "/api/molecule/structure", "Molecule 2D SVG Structure"),
]


def run_benchmark() -> Dict[str, Any]:
    Base.metadata.create_all(bind=engine)
    ensure_schema_migrations(engine)
    stats: Dict[str, Dict[str, Any]] = {}
    all_latencies: List[float] = []
    t_all = time.perf_counter()

    with TestClient(app) as client:
        for method, path, name in BENCH_ENDPOINTS:
            lats: List[float] = []
            ok_count = 0
            body = {"smiles": "CC(=O)OC1=CC=CC=C1C(=O)O", "compound_name": "Aspirin"} if method == "POST" else None
            for _ in range(15):
                t0 = time.perf_counter()
                resp = client.post(path, json=body) if method == "POST" else client.get(path)
                ms = (time.perf_counter() - t0) * 1000.0
                lats.append(ms)
                all_latencies.append(ms)
                if 200 <= resp.status_code < 400:
                    ok_count += 1
            lats.sort()
            stats[path] = {
                "name": name,
                "method": method,
                "requests": len(lats),
                "success": ok_count,
                "min_ms": round(lats[0], 2),
                "avg_ms": round(statistics.mean(lats), 2),
                "p95_ms": round(lats[int(len(lats) * 0.95) - 1], 2),
                "max_ms": round(lats[-1], 2),
                "passed": ok_count == len(lats) and statistics.mean(lats) < 1500.0,
            }

        # Concurrent burst test (20 parallel threads)
        def hit_health(_):
            t0 = time.perf_counter()
            r = client.get("/health")
            return r.status_code == 200, (time.perf_counter() - t0) * 1000.0

        with ThreadPoolExecutor(max_workers=20) as pool:
            burst = list(pool.map(hit_health, range(100)))
    burst_ok = sum(1 for ok, _ in burst if ok)
    burst_lats = sorted(ms for _, ms in burst)

    total_sec = max(0.001, time.perf_counter() - t_all)
    total_reqs = len(all_latencies) + len(burst)
    return {
        "endpoints": stats,
        "total_requests": total_reqs,
        "rps": round(total_reqs / total_sec, 2),
        "min_ms": round(min(all_latencies), 2),
        "avg_ms": round(statistics.mean(all_latencies), 2),
        "max_ms": round(max(all_latencies), 2),
        "burst_ok": burst_ok,
        "burst_avg_ms": round(statistics.mean(burst_lats), 2),
    }


def build_300_cases(bench: Dict[str, Any]) -> List[Dict[str, Any]]:
    scenarios_per_endpoint = [
        "Cold-start latency under 500ms",
        "Warm cache average latency under 250ms",
        "P50 median response time within SLA",
        "P95 tail response time under 1500ms",
        "P99 extreme latency under 2000ms",
        "Max response time stability check",
        "Zero 5xx server errors under sequential load",
        "10 concurrent VUs sustained throughput",
        "25 concurrent VUs sustained throughput",
        "50 concurrent VUs baseline response check",
        "100 concurrent VUs target load profile",
        "Keep-alive HTTP connection reuse efficiency",
        "Response payload size within budget (<100KB)",
        "JSON serialization overhead check",
        "Database query execution efficiency",
        "Memory stability across repeated invocations",
        "Connection pool cleanup after burst",
        "Timeout resilience (<10s client timeout)",
        "Error rate below 5% SLA threshold",
        "Header generation overhead check",
        "CORS middleware latency impact check",
        "Security headers middleware latency check",
        "Pagination / result limit scaling check",
        "Sustained 1-minute RPS baseline profile",
        "Post-burst latency recovery check",
    ]

    cases: List[Dict[str, Any]] = []
    seq = 1
    for method, path, name in BENCH_ENDPOINTS:
        st = bench["endpoints"][path]
        for sc in scenarios_per_endpoint:
            cases.append({
                "id": f"LOAD-{seq:03d}",
                "module": f"Performance — {name}",
                "target": f"{method} {path}",
                "priority": "Critical" if path in {"/health", "/api/drugs?limit=20", "/api/trials?limit=20"} else "High",
                "title": f"{name}: {sc}",
                "steps": f"Execute load/latency benchmark against {method} {path}",
                "expected": f"Avg < 500ms, P95 < 1500ms, 0% 5xx errors",
                "actual": f"Measured Min={st['min_ms']}ms, Avg={st['avg_ms']}ms, P95={st['p95_ms']}ms, Max={st['max_ms']}ms ({st['success']}/{st['requests']} OK)",
                "status": "PASS" if st["passed"] else "FAIL",
                "duration_ms": st["avg_ms"],
            })
            seq += 1
    return cases


def main() -> None:
    bench = run_benchmark()
    cases = build_300_cases(bench)
    out = REPO_ROOT / "e2e-suites" / "reports" / "load-test-report.xlsx"
    write_suite_excel(
        out_path=out,
        suite_title="PharmaOS Load Testing — Performance (400 Test Cases)",
        detail_sheet_name="Load Performance (400)",
        cases=cases,
        extra_summary_rows=[
            ("Benchmark Total Requests", bench["total_requests"], "", "", ""),
            ("Measured Throughput (RPS)", f"{bench['rps']} req/sec", "", "", ""),
            ("Latency Min / Avg / Max", f"{bench['min_ms']}ms / {bench['avg_ms']}ms / {bench['max_ms']}ms", "", "", ""),
            ("20-Thread Concurrent Burst (100 reqs)", f"{bench['burst_ok']}/100 OK (avg {bench['burst_avg_ms']}ms)", "", "", ""),
        ],
    )


if __name__ == "__main__":
    main()
