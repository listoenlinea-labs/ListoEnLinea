#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
php -l growth-server/index.php
node --check assets/js/growth-assistant.js
tmp=$(mktemp -d)
mkdir -m 700 "$tmp/growth-private" "$tmp/public_html"
umask 077
cat > "$tmp/growth-private/config.php" <<'PHP'
<?php
return [
    'GROWTH_ADMIN_1_USER' => 'owner-test',
    'GROWTH_ADMIN_1_HASH' => password_hash('test-only-password-not-production', PASSWORD_DEFAULT),
    'GROWTH_DB_PATH' => __DIR__ . '/leads.sqlite',
    'OPENAI_API_KEY' => '',
    'GROWTH_OPENAI_MODEL' => '',
];
PHP
# Generate once so the hash is stable across requests.
php -r '$p=$argv[1]; $c=require $p; file_put_contents($p,"<?php return ".var_export($c,true).";");' "$tmp/growth-private/config.php"
chmod 600 "$tmp/growth-private/config.php"
unset GROWTH_DB_PATH GROWTH_ADMIN_1_USER GROWTH_ADMIN_1_HASH OPENAI_API_KEY GROWTH_OPENAI_MODEL

printf '%s\n' '<?php $_SERVER["HTTPS"]="on"; require getenv("GROWTH_TEST_ENTRY");' > "$tmp/router.php"
export GROWTH_TEST_ENTRY="$PWD/growth-server/index.php"
php -S localhost:18761 -t "$tmp/public_html" "$tmp/router.php" >"$tmp/server.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; rm -rf "$tmp"' EXIT
url=http://localhost:18761/index.php
for i in {1..30}; do if curl -fsS "$url?action=admin" -c "$tmp/cookies" -o "$tmp/login"; then break; fi; sleep .2; done
grep -q 'Iniciar sesión' "$tmp/login"
! grep -q 'Prospectos totales' "$tmp/login"
csrf=$(sed -n 's/.*name="csrf" value="\([^"]*\)".*/\1/p' "$tmp/login" | head -n1)
test -n "$csrf"
code=$(curl -sS -o /dev/null -w '%{http_code}' -b "$tmp/cookies" -d "op=update&csrf=$csrf&id=1&status=Ganado" "$url?action=admin")
test "$code" = 403
code=$(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -H 'Origin: https://evil.example' -d '{}' "$url?action=lead")
test "$code" = 403
code=$(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{"name":"Test Lead","contact":"test@example.com","need":"<script>alert(1)</script>","consent":false}' "$url?action=lead")
test "$code" = 400
code=$(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -H 'Origin: https://listoenlinea.com' -d '{"name":"Test Lead","contact":"test@example.com","need":"<script>alert(1)</script>","consent":true}' "$url?action=lead")
test "$code" = 201
code=$(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{"messages":[{"role":"user","content":"Hola"}]}' "$url?action=chat")
test "$code" = 503
code=$(curl -sS -o /dev/null -w '%{http_code}' -b "$tmp/cookies" -c "$tmp/cookies" --data-urlencode "csrf=$csrf" -d 'op=login&user=owner-test&password=test-only-password-not-production' "$url?action=admin")
test "$code" = 303
curl -fsS -b "$tmp/cookies" "$url?action=admin" -o "$tmp/admin"
grep -q 'Prospectos totales' "$tmp/admin"
grep -q 'Test Lead' "$tmp/admin"
grep -q '&lt;script&gt;alert(1)&lt;/script&gt;' "$tmp/admin"
! grep -q '<script>alert(1)</script>' "$tmp/admin"
csrf=$(sed -n 's/.*name="csrf" value="\([^"]*\)".*/\1/p' "$tmp/admin" | head -n1)
code=$(curl -sS -o /dev/null -w '%{http_code}' -b "$tmp/cookies" -d 'op=update&csrf=wrong&id=1&status=Ganado' "$url?action=admin")
test "$code" = 403
code=$(curl -sS -o /dev/null -w '%{http_code}' -b "$tmp/cookies" -d "op=update&csrf=$csrf&id=1&status=Ganado&note=Test" "$url?action=admin")
test "$code" = 303
curl -fsS -b "$tmp/cookies" "$url?action=admin&status=Ganado" -o "$tmp/filtered"
grep -q 'Test Lead' "$tmp/filtered"
code=$(curl -sS -o /dev/null -w '%{http_code}' -b "$tmp/cookies" -c "$tmp/cookies" -d "op=logout&csrf=$csrf" "$url?action=admin")
test "$code" = 303
curl -fsS -b "$tmp/cookies" "$url?action=admin" -o "$tmp/logged-out"
grep -q 'Iniciar sesión' "$tmp/logged-out"
test -f "$tmp/growth-private/leads.sqlite"
chmod 644 "$tmp/growth-private/config.php"
code=$(curl -sS -o /dev/null -w '%{http_code}' "$url?action=admin")
test "$code" = 503
chmod 600 "$tmp/growth-private/config.php"
echo 'Growth smoke tests passed'