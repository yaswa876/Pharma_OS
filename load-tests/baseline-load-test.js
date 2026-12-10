import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * PharmaOS Baseline / Load Test (k6)
 * - 100 Virtual Users (VUs)
 * - Continuous execution for 1 minute
 * - Measures RPS and Min / Avg / P95 / Max response times
 *
 * Run locally:
 *   k6 run load-tests/baseline-load-test.js
 */
export const options = {
  vus: 100,
  duration: '1m',
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1500', 'avg<500'],
  },
};

const BASE_URL = __ENV.API_BASE_URL || 'http://127.0.0.1:8000';

const ENDPOINTS = [
  '/health',
  '/api/drugs?limit=20',
  '/api/trials?limit=20',
  '/api/biomarkers',
  '/api/regulatory?limit=20',
  '/api/analytics/overview',
  '/api/analytics/trial-phases',
];

export default function () {
  const path = ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)];
  const res = http.get(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json' },
  });

  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 1500ms': (r) => r.timings.duration < 1500,
  });

  sleep(0.1);
}

