-- Made-up data for the end-to-end tests: three years of days up to yesterday, Hevy workouts
-- and three stages, for the user whose email is :email. Every value is invented.
--
-- Run by e2e/global-setup.ts before each run, because the next rebuild of the API replaces
-- these rows:  psql "$E2E_DATABASE_URL" -v email="$E2E_EMAIL" -f e2e/seed.sql
--
-- It refuses any database that is not the local one of tonalli-api's docker-compose.yml.

\set ON_ERROR_STOP on

SELECT :'HOST' IN ('localhost', '127.0.0.1', '::1') AS local_host \gset
\if :local_host
\else
  \echo 'seed.sql: refused, the host is not localhost'
  SELECT 1 / 0 AS refused;
\endif

DO $$
BEGIN
  IF current_database() <> 'tonalli' OR current_user <> 'tonalli' THEN
    RAISE EXCEPTION 'seed.sql: refused, % as % is not the local database of docker-compose.yml', current_database(), current_user;
  END IF;
END $$;

BEGIN;

SELECT coalesce((SELECT id::text FROM users WHERE email = :'email'), '') AS user_id \gset
SELECT :'user_id' <> '' AS has_user \gset
\if :has_user
\else
  \echo 'seed.sql: no user with that email; create it first with pnpm user:create in tonalli-api'
  SELECT 1 / 0 AS no_user;
\endif

DELETE FROM daily_summary WHERE user_id = :'user_id';
DELETE FROM workouts WHERE user_id = :'user_id';
DELETE FROM stages WHERE user_id = :'user_id';
DELETE FROM body_measurements WHERE user_id = :'user_id';
-- The scale: without its raw file the same CSV uploads again as new.
DELETE FROM renpho_measurements WHERE user_id = :'user_id';
DELETE FROM raw_payloads WHERE user_id = :'user_id' AND source = 'renpho_csv';
DELETE FROM source_status WHERE user_id = :'user_id' AND source = 'renpho';

-- Days in Mexico City; yesterday is the last complete one.
CREATE TEMP TABLE e2e_days AS
SELECT day::date, row_number() OVER (ORDER BY day) - 1 AS i
FROM generate_series(
  (now() AT TIME ZONE 'America/Mexico_City')::date - interval '3 years',
  (now() AT TIME ZONE 'America/Mexico_City')::date - 1,
  interval '1 day'
) AS day;

INSERT INTO exercise_templates (id, title, type, primary_muscle, secondary_muscles, equipment, is_custom) VALUES
  ('E2E0001', 'Press de ejemplo', 'weight_reps', 'chest', '{triceps,shoulders}', 'barbell', true),
  ('E2E0002', 'Sentadilla de ejemplo', 'weight_reps', 'quadriceps', '{glutes}', 'barbell', true),
  ('E2E0003', 'Remo de ejemplo', 'weight_reps', 'upper_back', '{biceps}', 'dumbbell', true)
ON CONFLICT (id) DO NOTHING;

-- Strength on Mondays and Thursdays, 50 minutes at 7:00.
INSERT INTO workouts (user_id, origin, external_id, activity_type, title, source_name, started_at, ended_at, local_day)
SELECT :'user_id', 'hevy', 'e2e-' || d.day, 'strength',
       CASE WHEN extract(isodow FROM d.day) = 1 THEN 'Torso de ejemplo' ELSE 'Pierna de ejemplo' END,
       'Hevy',
       (d.day + time '07:00') AT TIME ZONE 'America/Mexico_City',
       (d.day + time '07:50') AT TIME ZONE 'America/Mexico_City',
       d.day
FROM e2e_days d
WHERE extract(isodow FROM d.day) IN (1, 4)
  -- A month without workouts, so the charts have a gap.
  AND NOT (d.day >= (SELECT min(day) FROM e2e_days) + 400 AND d.day < (SELECT min(day) FROM e2e_days) + 430);

INSERT INTO workout_exercises (workout_id, position, template_id)
SELECT w.id, e.position, e.template_id
FROM workouts w
CROSS JOIN (VALUES (0, 'E2E0001'), (1, 'E2E0002'), (2, 'E2E0003')) AS e(position, template_id)
WHERE w.user_id = :'user_id';

-- Three sets each, slowly heavier over the three years.
INSERT INTO workout_sets (workout_exercise_id, position, set_type, weight_kg, reps)
SELECT we.id, s.position, 'normal',
       round((30 + 10 * we.position + (w.local_day - (SELECT min(day) FROM e2e_days)) / 60.0)::numeric / 2.5) * 2.5,
       10 - s.position
FROM workout_exercises we
JOIN workouts w ON w.id = we.workout_id
CROSS JOIN generate_series(0, 2) AS s(position)
WHERE w.user_id = :'user_id';

INSERT INTO daily_summary (user_id, day, weight_kg, body_fat_pct, lean_mass_kg, active_kcal, basal_kcal, total_kcal,
                           steps, exercise_min, sleep_min, resting_hr, hrv_sdnn, vo2max, workouts, strength_sessions,
                           has_watch_data)
SELECT :'user_id', d.day,
       -- The scale on four days of seven.
       CASE WHEN d.i % 7 IN (0, 2, 4, 5) THEN round((70 + 4 * sin(d.i / 90.0))::numeric, 2) END,
       CASE WHEN d.i % 7 IN (0, 2, 4, 5) THEN round((22 + 2 * sin(d.i / 90.0))::numeric, 1) END,
       CASE WHEN d.i % 7 IN (0, 2, 4, 5) THEN round((52 + sin(d.i / 120.0))::numeric, 2) END,
       w.active, 1600, w.active + 1600,
       w.steps, 20 + d.i % 40, 380 + (d.i * 37) % 90,
       round((60 + 3 * sin(d.i / 30.0))::numeric, 1),
       round((45 + 8 * sin(d.i / 20.0))::numeric, 1),
       round((38 + d.i / 1000.0)::numeric, 1),
       (SELECT count(*) FROM workouts x WHERE x.user_id = :'user_id' AND x.local_day = d.day),
       (SELECT count(*) FROM workouts x WHERE x.user_id = :'user_id' AND x.local_day = d.day),
       -- Two weeks without the watch, a year ago.
       NOT (d.i BETWEEN 700 AND 713)
FROM e2e_days d
CROSS JOIN LATERAL (
  SELECT CASE WHEN d.i BETWEEN 700 AND 713 THEN NULL ELSE 300 + (d.i * 53) % 400 END::numeric AS active,
         CASE WHEN d.i BETWEEN 700 AND 713 THEN NULL ELSE 6000 + (d.i * 977) % 7000 END AS steps
) AS w;

-- The same body data as Health would send it: the upload of the scale CSV rebuilds daily_summary
-- from the source tables, and without these rows weight and fat mass would be gone after it.
INSERT INTO body_measurements (user_id, metric, measured_at, local_day, value, source_name)
SELECT s.user_id, m.metric, (s.day + time '07:00') AT TIME ZONE 'America/Mexico_City', s.day, m.value, 'e2e'
FROM daily_summary s
CROSS JOIN LATERAL (VALUES ('weight_kg', s.weight_kg), ('body_fat_pct', s.body_fat_pct),
                           ('lean_mass_kg', s.lean_mass_kg)) AS m(metric, value)
WHERE s.user_id = :'user_id' AND m.value IS NOT NULL;

-- Three stages with generic names; the last one is open.
INSERT INTO stages (user_id, name, kind, starts_on, ends_on)
SELECT :'user_id', name, kind, starts_on, ends_on
FROM (
  SELECT 'Etapa de ejemplo A' AS name, 'deficit' AS kind, min(day) + 100 AS starts_on, min(day) + 299 AS ends_on FROM e2e_days
  UNION ALL
  SELECT 'Etapa de ejemplo B', 'transition', min(day) + 300, min(day) + 399 FROM e2e_days
  UNION ALL
  SELECT 'Etapa de ejemplo C', 'maintenance', max(day) - 200, NULL FROM e2e_days
) AS s;

COMMIT;

SELECT (SELECT count(*) FROM daily_summary WHERE user_id = :'user_id') AS days,
       (SELECT count(*) FROM workouts WHERE user_id = :'user_id') AS workouts,
       (SELECT count(*) FROM stages WHERE user_id = :'user_id') AS stages;
