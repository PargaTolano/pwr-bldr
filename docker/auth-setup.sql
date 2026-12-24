-- What Supabase Auth needs before its first start (feature 008, research R4). Safe to run again.
CREATE SCHEMA IF NOT EXISTS auth;
-- One of Auth's migrations grants to a role named "postgres".
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'postgres') THEN
    CREATE ROLE postgres NOLOGIN;
  END IF;
END $$;
