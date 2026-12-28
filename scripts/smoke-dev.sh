#!/usr/bin/env bash
# Public DEV-only contract. Never use credentials, send mutations or follow redirects.
set -euo pipefail
api=https://ysuper-be-dev.onrender.com
site=https://ysuper-fe-dev.vercel.app
untrusted=https://untrusted.example.invalid
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
request() {
  local label=$1 expected=$2
  shift 2
  local actual
  actual=$(curl -sS --proto '=https' --max-time 120 --retry 2 --retry-delay 3 -D "$work/$label.headers" -o "$work/$label.body" -w '%{http_code}' "$@")
  [[ "$actual" == "$expected" ]] || { echo "$label: expected HTTP $expected, got $actual"; exit 1; }
  echo "PASS $label HTTP $actual"
}
allow() { grep -Eiq '^access-control-allow-origin: https://ysuper-fe-dev\.vercel\.app[[:space:]]*$' "$work/$1.headers"; }
deny() { if grep -Eiq '^access-control-allow-origin:' "$work/$1.headers"; then echo "FAIL unexpected CORS allowance ($1)"; exit 1; fi; }
request fe 200 "$site/"
request live 200 "$api/health/live"
request ready 200 "$api/health/ready"
request info-allowed 200 -H "Origin: $site" "$api/api/v1/info"
allow info-allowed
python3 - "$work/info-allowed.body" <<'PY'
import json, sys
with open(sys.argv[1]) as f:
    data = json.load(f)
assert data.get("name") == "YSuper" and isinstance(data.get("version"), str)
PY
request info-denied 200 -H "Origin: $untrusted" "$api/api/v1/info"
deny info-denied
request options-allowed 204 -X OPTIONS -H "Origin: $site" -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization' "$api/api/v1/info"
allow options-allowed
grep -Eiq '^access-control-allow-methods:.*GET' "$work/options-allowed.headers"
grep -Eiq '^access-control-allow-headers:.*authorization' "$work/options-allowed.headers"
request options-denied 204 -X OPTIONS -H "Origin: $untrusted" -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization' "$api/api/v1/info"
deny options-denied
echo 'PASS exact CORS headers / negative origin / preflight; public DEV health and info.'
