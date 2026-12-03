import { check, sleep } from 'k6';
import http from 'k6/http';

const port = __ENV.HIRED_API_PORT ?? '3000';
if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
  throw new Error('HIRED_API_PORT must be a port number from 1 to 65535.');
}

export const options = {
  scenarios: {
    health_smoke: {
      executor: 'per-vu-iterations',
      vus: 1,
      iterations: 5,
      maxDuration: '20s',
    },
  },
  thresholds: {
    http_reqs: ['count==5'],
    http_req_failed: ['rate==0'],
    checks: ['rate==1'],
    http_req_duration: ['p(95)<1000'],
  },
};

export default function () {
  const response = http.get(`http://127.0.0.1:${port}/health`, {
    redirects: 0,
    timeout: '3s',
  });

  let health = null;
  try {
    health = response.json();
  } catch {
    // Non-JSON responses fail the health checks below.
  }

  check(response, {
    'HTTP status is 200': (result) => result.status === 200,
    'API status is UP': () => health?.status === 'UP',
    'database is connected': () => health?.services?.database === 'CONNECTED',
  });
  sleep(1);
}
