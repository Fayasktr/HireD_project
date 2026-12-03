import { check, sleep } from 'k6';
import http from 'k6/http';

const base = (__ENV.BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const ordersPath = '/api/v1/company/orders';
const tags = { phase: 'workload' };

function json(response) {
  try {
    return response.json();
  } catch {
    return null;
  }
}

export function setup() {
  if (!__ENV.K6_COMPANY_EMAIL || !__ENV.K6_COMPANY_PASSWORD) {
    throw new Error('Set K6_COMPANY_EMAIL and K6_COMPANY_PASSWORD for a test company.');
  }

  const response = http.post(`${base}/api/v1/company/auth/login`, JSON.stringify({
    email: __ENV.K6_COMPANY_EMAIL,
    password: __ENV.K6_COMPANY_PASSWORD,
  }), {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'company login', phase: 'setup' },
    redirects: 0,
  });
  const token = json(response)?.data?.accessToken;
  if (response.status !== 200 || typeof token !== 'string' || !token) {
    throw new Error(`Company login failed (HTTP ${response.status}). Check the test account and password-change status.`);
  }

  return { token };
}

export default function ({ token }) {
  const health = http.get(`${base}/health`, {
    tags: { ...tags, name: 'health' }, redirects: 0,
  });
  check(health, {
    'health: HTTP 200 and database connected': (r) =>
      r.status === 200 && json(r)?.services?.database === 'CONNECTED',
  }, tags);

  const headers = { Authorization: `Bearer ${token}` };
  const orders = http.get(`${base}${ordersPath}?page=1&limit=20`, {
    headers, tags: { ...tags, name: 'company order list' }, redirects: 0,
  });
  const items = json(orders)?.data?.tripRequests;
  const hasList = check(orders, {
    'order list: HTTP 200 and an order array': (r) =>
      r.status === 200 && Array.isArray(items),
  }, tags);

  if (hasList && items.length > 0) {
    const order = items[Math.floor(Math.random() * items.length)];
    if (check(order, { 'order list item has an ID': (item) => Boolean(item?.id) }, tags)) {
      const detail = http.get(`${base}${ordersPath}/${encodeURIComponent(order.id)}`, {
        headers, tags: { ...tags, name: 'company order detail' }, redirects: 0,
      });
      check(detail, {
        'order detail: HTTP 200 and matching ID': (r) =>
          r.status === 200 && json(r)?.data?.tripRequest?.id === order.id,
      }, tags);
    }
  }

  sleep(1);
}
