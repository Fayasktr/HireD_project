# k6 API smoke testing proof of concept

Use this smoke test to check the local HireD API and its database before running the authenticated company workload. One virtual user sends five requests to [`GET /health`](../api/public/README.md#get-health), spaced one second apart. The test uses no credentials and makes read-only requests to `127.0.0.1`.

## Run the test

Install k6 and start the backend with a local test database. [k6 installation](https://grafana.com/docs/k6/latest/set-up/install-k6/) · [HireD developer setup](../developer-guide.md)

From the repository root, run:

```sh
k6 run docs/load-testing/k6/health-smoke.js
```

The test uses port `3000` by default. If your local API uses a different port, pass `-e HIRED_API_PORT=3100` after `k6 run` and substitute your port. See the [runnable script](../load-testing/k6/health-smoke.js).

## Read the result

A passing run completes all five requests, returns HTTP 200 with `status` set to `UP` and `services.database` set to `CONNECTED`, and has a 95th-percentile response time below 1,000 ms. The latency limit is a starting point for this local smoke test. k6 exits with a nonzero status if a threshold fails. [k6 thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/)

If the test fails, check that the backend is listening on the selected port and can connect to its test database. Once the smoke test passes, use the [authenticated load-testing scripts](../../backend/load-tests/LOAD_TESTING.md) to check company orders. The [load and stress test report](../load-testing/README.md) records the earlier runs and their environments.

## Verification on December 3, 2026

| Environment | Requests | Checks passed | Response time p95 | k6 exit status |
| --- | ---: | ---: | ---: | ---: |
| Local HireD API and PostgreSQL | 5 | 15 of 15 | 13.22 ms | 0 |
| Local fixture returning HTTP 200 with a disconnected database | 5 | 10 of 15 | — | 99 |
