\set ON_ERROR_STOP on
\if :{?scale}
\else
  \set scale 1
\endif

BEGIN;
DO $$
BEGIN
  IF current_database() NOT IN ('codecrew_perf', 'codecrew_perf_large')
    OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet
    OR EXISTS (SELECT 1 FROM users) OR EXISTS (SELECT 1 FROM regions) THEN
    RAISE EXCEPTION 'Use a freshly migrated disposable performance database on 127.0.0.1';
  END IF;
END $$;

INSERT INTO regions (id, name, code, updated_at)
SELECT md5('region-' || n)::uuid, 'Performance region ' || n, 'PERF-' || n, now()
FROM generate_series(1, 5) n;

INSERT INTO users (id, full_name, email, password_hash, status, updated_at)
SELECT md5('user-' || n)::uuid, 'Driver ' || n, 'perf-driver-' || n || '@example.test', 'test-only', 'ACTIVE'::"UserStatus", now()
FROM generate_series(1, 250 * :scale) n
UNION ALL
SELECT md5('client-' || n)::uuid, 'Client ' || n, 'perf-client-' || n || '@example.test', 'test-only', 'ACTIVE'::"UserStatus", now()
FROM generate_series(1, 100 * :scale) n;

INSERT INTO drivers (id, user_id, driver_code, region_id, status, updated_at)
SELECT md5('driver-' || n)::uuid, md5('user-' || n)::uuid, 'PERF-DRV-' || n,
  md5('region-' || (1 + n % 5))::uuid, 'ACTIVE', now()
FROM generate_series(1, 250 * :scale) n;

INSERT INTO leave_requests (id, driver_id, for_date, updated_at)
SELECT md5('leave-' || n || '-' || day)::uuid, md5('driver-' || n)::uuid, DATE '2026-11-27' - day, now()
FROM generate_series(1, 250 * :scale) n CROSS JOIN generate_series(0, 89) day;

INSERT INTO companies (id, user_id, company_name, contact_person, address, driver_split_percent,
  company_split_percent, is_active, is_suspended, must_change_password, updated_at)
SELECT md5('company-' || n)::uuid, md5('client-' || n)::uuid, 'Performance company ' || n,
  'Contact ' || n, 'Test address', 25, 75, n % 3 = 0, n % 11 = 0, n % 2 = 0, now()
FROM generate_series(1, 100 * :scale) n;

INSERT INTO company_regions (company_id, region_id)
SELECT md5('company-' || n)::uuid, md5('region-' || (1 + n % 5))::uuid
FROM generate_series(1, 100 * :scale) n;

INSERT INTO statements (id, company_id, statement_number, month, total_trip_amount, total_driver_share,
  total_company_share, updated_at)
SELECT md5('statement-' || n)::uuid, md5('company-' || n)::uuid, 'PERF-ST-' || n, '2026-11', 0, 0, 0, now()
FROM generate_series(1, 90 * :scale) n;

INSERT INTO orders (id, company_id, code, pickup_region_id, created_at, updated_at)
SELECT md5('order-' || n)::uuid, md5('company-' || (1 + n % (100 * :scale)))::uuid, 'PERF-ORD-' || n,
  md5('region-' || (1 + (n / 7) % 5))::uuid, TIMESTAMPTZ '2026-11-27 03:00Z' - n % 40 * INTERVAL '1 day', now()
FROM generate_series(1, 4000 * :scale) n;

INSERT INTO trips (id, order_id, driver_id, code, pickup_region_id, status, scheduled_at, company, updated_at)
SELECT md5('trip-' || n)::uuid, md5('order-' || n)::uuid, md5('driver-' || (1 + n % (250 * :scale)))::uuid,
  'PERF-TRP-' || n, md5('region-' || (1 + (n / 7) % 5))::uuid,
  (CASE WHEN n % 29 = 0 THEN 'ASSIGNED' WHEN n % 31 = 0 THEN 'ONGOING' ELSE 'CLOSED' END)::"TripStatus",
  TIMESTAMPTZ '2026-11-27 03:00Z' - n % 40 * INTERVAL '1 day' + n % 1200 * INTERVAL '1 minute', 'Performance fixture', now()
FROM generate_series(1, 4000 * :scale) n;

INSERT INTO trip_executions (trip_id, started_at, completed_at)
SELECT id, scheduled_at, CASE WHEN status = 'CLOSED' THEN scheduled_at + INTERVAL '1 hour' END
FROM trips WHERE status IN ('ONGOING', 'CLOSED');

INSERT INTO trip_routes (trip_id, pickup_latitude, pickup_longitude, destination_latitude,
  destination_longitude, pickup_address, drop_address, vehicle_needed, distance_km, eta_minutes)
SELECT id, 10, 76, 10.1, 76.1, 'Test pickup', 'Test destination', 'Car', 18, 45 FROM trips;

COMMIT;
ANALYZE;
