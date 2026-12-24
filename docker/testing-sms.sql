-- Development testing only: Auth's send SMS hook writes each text here instead of sending it, so
-- tests and the visual check can read the codes. Never installed in a normal run.
CREATE SCHEMA IF NOT EXISTS testing;
CREATE TABLE IF NOT EXISTS testing.sms (id serial PRIMARY KEY, phone text NOT NULL, otp text NOT NULL);

CREATE OR REPLACE FUNCTION testing.send_sms(event jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO testing.sms (phone, otp)
  VALUES (replace(event->'sms'->>'phone', '+', ''), event->'sms'->>'otp');
  RETURN '{}'::jsonb;
END $$;
