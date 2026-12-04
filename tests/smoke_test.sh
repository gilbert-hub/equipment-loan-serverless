#!/usr/bin/env bash
# Smoke test untuk Equipment Loan API.
# Pemakaian:
#   export API_URL="<FUNCTION_URL>"   # tanpa garis miring di akhir
#   export API_KEY="<API_KEY>"
#   bash tests/smoke_test.sh

set -u

if [ -z "${API_URL:-}" ] || [ -z "${API_KEY:-}" ]; then
  echo "Set API_URL dan API_KEY terlebih dahulu."
  exit 1
fi

PASS=0
FAIL=0

# check <nama> <status_diharapkan> <argumen curl...>
check() {
  local name="$1" expected="$2"
  shift 2
  local status
  status=$(curl -s -o /dev/null -w "%{http_code}" "$@")
  if [ "$status" = "$expected" ]; then
    echo "PASS  $name (HTTP $status)"
    PASS=$((PASS + 1))
  else
    echo "FAIL  $name (diharapkan $expected, dapat $status)"
    FAIL=$((FAIL + 1))
  fi
}

AUTH=(-H "x-api-key: $API_KEY")
JSON=(-H "Content-Type: application/json")
ID="smoke-$(date +%s)"

echo "== Keamanan =="
check "tanpa API key ditolak" 401 "$API_URL/equipment"
check "API key salah ditolak" 401 "$API_URL/equipment" -H "x-api-key: salah"

echo "== CRUD =="
check "create" 201 -X POST "$API_URL/equipment" "${AUTH[@]}" "${JSON[@]}" \
  -d "{\"id\":\"$ID\",\"name\":\"Alat uji\",\"category\":\"uji\"}"
check "list" 200 "$API_URL/equipment" "${AUTH[@]}"
check "get detail" 200 "$API_URL/equipment/$ID" "${AUTH[@]}"
check "update" 200 -X PUT "$API_URL/equipment/$ID" "${AUTH[@]}" "${JSON[@]}" \
  -d '{"status":"borrowed","borrower":"Tester"}'

echo "== Validasi dan error =="
check "id duplikat (409)" 409 -X POST "$API_URL/equipment" "${AUTH[@]}" "${JSON[@]}" \
  -d "{\"id\":\"$ID\",\"name\":\"Alat uji\"}"
check "id tidak valid (400)" 400 -X POST "$API_URL/equipment" "${AUTH[@]}" "${JSON[@]}" \
  -d '{"id":"bad id!","name":"x"}'
check "status tidak valid (400)" 400 -X POST "$API_URL/equipment" "${AUTH[@]}" "${JSON[@]}" \
  -d '{"id":"smoke-bad","name":"x","status":"rusak"}'
check "body bukan JSON (400)" 400 -X POST "$API_URL/equipment" "${AUTH[@]}" "${JSON[@]}" \
  -d 'bukan json'
check "id tidak ada (404)" 404 "$API_URL/equipment/tidak-ada-$ID" "${AUTH[@]}"
check "route tidak dikenal (404)" 404 "$API_URL/foo" "${AUTH[@]}"

echo "== Pembersihan data uji =="
check "delete" 200 -X DELETE "$API_URL/equipment/$ID" "${AUTH[@]}"
check "get setelah delete (404)" 404 "$API_URL/equipment/$ID" "${AUTH[@]}"

echo
echo "Hasil: $PASS lulus, $FAIL gagal"
[ "$FAIL" -eq 0 ]
