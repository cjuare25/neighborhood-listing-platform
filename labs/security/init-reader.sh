#!/bin/sh
set -eu

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  --set=app_password="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE security_reader LOGIN PASSWORD :'app_password';
GRANT CONNECT ON DATABASE neighborhood_chaos TO security_reader;
GRANT USAGE ON SCHEMA public TO security_reader;
GRANT SELECT ON TABLE public.properties TO security_reader;
ALTER ROLE security_reader SET default_transaction_read_only = on;
SQL
