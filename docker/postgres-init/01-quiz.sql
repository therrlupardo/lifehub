-- Local dev only: runs once, when the postgres container initialises a FRESH
-- (empty) data volume — mounted by docker-compose.dev.yml. It does NOT run on an
-- existing volume; there (and on the Pi) apply the same statements by hand, see
-- docs/stack.md § "Quiz piłkarski".
--
-- The quiz (#138, ADR 0002) gets its own role `quiz`, owner of schema `quiz`,
-- with no rights to lifehub's `public` schema. Dev password: `quiz` (matches
-- QUIZ_DATABASE_URL in .env.example).
CREATE ROLE quiz LOGIN PASSWORD 'quiz';
CREATE SCHEMA quiz AUTHORIZATION quiz;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
