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
    'GROWTH_RESET_EMAIL' => 'owner@example.test',
    'GROWTH_RESET_FROM' => 'no-reply@example.test',
    'GROWTH_META_INBOX_ENABLED' => '1',
    'GROWTH_META_APP_SECRET' => 'fixture-secret-not-production-2026',
    'GROWTH_META_VERIFY_TOKEN' => 'fixture-verification-not-production',
    'GROWTH_WA_PHONE_ID' => '123456789',
    'GROWTH_FB_PAGE_ID' => '234567890',
    'GROWTH_IG_ACCOUNT_ID' => '345678901',
];
PHP
# Generate once so the hash is stable across requests.
php -r '$p=$argv[1]; $c=require $p; file_put_contents($p,"<?php return ".var_export($c,true).";");' "$tmp/growth-private/config.php"
chmod 600 "$tmp/growth-private/config.php"
unset GROWTH_DB_PATH GROWTH_ADMIN_1_USER GROWTH_ADMIN_1_HASH OPENAI_API_KEY GROWTH_OPENAI_MODEL

printf '%s\n' '<?php $_SERVER["HTTPS"]="on"; require getenv("GROWTH_TEST_ENTRY");' > "$tmp/router.php"
export GROWTH_TEST_ENTRY="$PWD/growth-server/index.php"
cat > "$tmp/sendmail" <<'SH'
#!/usr/bin/env bash
cat > "$GROWTH_TEST_MAIL"
SH
chmod 700 "$tmp/sendmail"
export GROWTH_TEST_MAIL="$tmp/mail"
php -d "sendmail_path=$tmp/sendmail" -S localhost:18761 -t "$tmp/public_html" "$tmp/router.php" >"$tmp/server.log" 2>&1 &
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
challenge=$(curl -fsS "$url?action=meta_webhook&hub.mode=subscribe&hub.verify_token=fixture-verification-not-production&hub.challenge=12345")
test "$challenge" = 12345
code=$(curl -sS -o /dev/null -w '%{http_code}' -d '{}' "$url?action=meta_webhook")
test "$code" = 403
payload=$(php -r '$m=["type"=>"text","from"=>"1111111111","id"=>"fixture-msg-1","timestamp"=>(string)time(),"text"=>["body"=>"Mensaje de prueba firmado"]]; $v=["metadata"=>["phone_number_id"=>"123456789"],"messages"=>[$m]]; echo json_encode(["object"=>"whatsapp_business_account","entry"=>[["changes"=>[["value"=>$v]]]]]);')
sig=$(printf '%s' "$payload" | php -r 'echo hash_hmac("sha256",stream_get_contents(STDIN),"fixture-secret-not-production-2026");')
for i in 1 2; do
 curl -fsS -H "X-Hub-Signature-256: sha256=$sig" -H 'Content-Type: application/json' -d "$payload" "$url?action=meta_webhook" >/dev/null
done
php -r '$db=new PDO("sqlite:".$argv[1]); if((int)$db->query("SELECT COUNT(*) FROM growth_inbox")->fetchColumn()!==1)exit(1);' "$tmp/growth-private/leads.sqlite"
grep -q 'Captación de prospectos' "$tmp/admin"
grep -q 'Distribución comercial' "$tmp/admin"
grep -q 'Sin configurar' "$tmp/admin"
grep -q 'toggle-password' "$tmp/login"
curl -fsS "$url?action=admin&view=forgot" -b "$tmp/cookies" -c "$tmp/cookies" -o "$tmp/forgot"
csrf=$(sed -n 's/.*name="csrf" value="\([^"]*\)".*/\1/p' "$tmp/forgot" | head -n1)
curl -fsS -b "$tmp/cookies" -c "$tmp/cookies" -d "op=request_reset&csrf=$csrf" "$url?action=admin&view=forgot" -o "$tmp/request"
grep -q 'owner@example.test' "$tmp/mail"
token=$(grep -oE 'token=[a-f0-9]{64}' "$tmp/mail" | head -n1 | cut -d= -f2)
test -n "$token"
curl -fsS -b "$tmp/cookies" "$url?action=admin&view=reset&token=$token" -o "$tmp/reset"
csrf=$(sed -n 's/.*name="csrf" value="\([^"]*\)".*/\1/p' "$tmp/reset" | head -n1)
code=$(curl -sS -o /dev/null -w '%{http_code}' -b "$tmp/cookies" -c "$tmp/cookies" -d "op=reset_password&csrf=$csrf&reset_token=$token&password=another-test-password-2026&confirm_password=another-test-password-2026" "$url?action=admin&view=reset")
test "$code" = 303
curl -fsS -b "$tmp/cookies" -c "$tmp/cookies" "$url?action=admin" -o "$tmp/new-login"
csrf=$(sed -n 's/.*name="csrf" value="\([^"]*\)".*/\1/p' "$tmp/new-login" | head -n1)
curl -fsS -b "$tmp/cookies" -d "op=reset_password&csrf=$csrf&reset_token=$token&password=third-test-password-2026&confirm_password=third-test-password-2026" "$url?action=admin&view=reset" -o "$tmp/reused"
grep -q 'El enlace ya no es válido' "$tmp/reused"
curl -fsS -b "$tmp/cookies" -d "op=login&csrf=$csrf&user=owner-test&password=test-only-password-not-production" "$url?action=admin" -o "$tmp/old-password"
grep -q 'Usuario o contraseña incorrectos' "$tmp/old-password"
code=$(curl -sS -o /dev/null -w '%{http_code}' -b "$tmp/cookies" -c "$tmp/cookies" -d "op=login&csrf=$csrf&user=owner-test&password=another-test-password-2026" "$url?action=admin")
test "$code" = 303
curl -fsS -b "$tmp/cookies" "$url?action=admin&q=Test%20Lead" -o "$tmp/search"
grep -q 'Test Lead' "$tmp/search"
curl -fsS -b "$tmp/cookies" "$url?action=admin&q=NoMatchExample" -o "$tmp/no-match"
! grep -q 'test@example.com' "$tmp/no-match"
test -f "$tmp/growth-private/leads.sqlite"
chmod 644 "$tmp/growth-private/config.php"
code=$(curl -sS -o /dev/null -w '%{http_code}' "$url?action=admin")
test "$code" = 503
chmod 600 "$tmp/growth-private/config.php"
echo 'Growth smoke tests passed'