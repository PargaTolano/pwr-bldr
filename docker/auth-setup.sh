#!/bin/sh
# Prepares the databases for Supabase Auth: the development one and the test one.
set -eu
run() { psql -v ON_ERROR_STOP=1 -q -h db -U pwr -d "$1" -f "$2"; }

run pwr_bldr /setup/auth-setup.sql
if [ -z "$(psql -h db -U pwr -d pwr_bldr -tAc "SELECT 1 FROM pg_database WHERE datname = 'pwr_bldr_test'")" ]; then
  createdb -h db -U pwr pwr_bldr_test
fi
run pwr_bldr_test /setup/auth-setup.sql
run pwr_bldr_test /setup/testing-sms.sql
# The visual check reads text codes from the development database of its own project.
if [ "${TEXT_HOOK_IN_DEV:-false}" = "true" ]; then run pwr_bldr /setup/testing-sms.sql; fi
