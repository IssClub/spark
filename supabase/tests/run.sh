#!/usr/bin/env bash
# מריץ את כל המיגרציות ואת בדיקות ההרשאות על PostgreSQL נקי.
# שימוש: supabase/tests/run.sh [psql connection args]   (למשל: -h localhost -U postgres)
# מקומית: PGUSER=postgres supabase/tests/run.sh   (נדרשת גישת superuser למסד בדיקה)
set -euo pipefail
cd "$(dirname "$0")/.."
DB=${SPARK_TEST_DB:-spark_test}
PSQL="psql -v ON_ERROR_STOP=1 -q $*"
$PSQL -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in tests/00_stub.sql 001_schema.sql 002_platform_admin.sql 003_child_accounts.sql tests/10_rls_child.sql; do
  [ -f "$f" ] || continue
  echo "== $f"
  $PSQL -d "$DB" -f "$f"
done
echo "כל בדיקות ההרשאות עברו"
