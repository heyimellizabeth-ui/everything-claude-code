#!/usr/bin/env bash
# Run: bash projects/ai-spend-audit/tests/contact.test.sh
# Exercises contact.php request paths in the PHP CLI with a throwaway config.
set -u
SITE="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
cp "$SITE/contact.php" "$WORK/"
FAIL=0

write_config() { # $1 = to address
  cat > "$WORK/contact-config.php" <<EOF
<?php return ['to' => '$1', 'from' => 'website@test.local', 'subject_prefix' => '[Test]', 'rate_limit_per_hour' => 50];
EOF
}

# Prelude: fake the request, then run the handler. mail() is routed to a file via sendmail_path.
cat > "$WORK/run.php" <<'EOF'
<?php
$req = json_decode(getenv('REQ'), true);
$_SERVER = array_merge($_SERVER, [
  'REQUEST_METHOD' => $req['method'], 'HTTP_HOST' => 'site.test',
  'HTTP_ACCEPT' => 'application/json', 'REMOTE_ADDR' => $req['ip'] ?? '10.0.0.1',
], $req['server'] ?? []);
$_POST = $req['post'] ?? [];
require __DIR__ . '/contact.php';
EOF

VALID='{"name":"Ann","email":"ann@corp.test","company":"Corp BV","staff":"100 to 300","renewal":"Within 90 days","interest":"Snapshot (€495)","message":"Hi"}'

check() { # $1 name, $2 request json, $3 expected substring
  local out
  out="$(REQ="$2" php -d sendmail_path="tee -a $WORK/mail.txt >/dev/null" "$WORK/run.php" 2>/dev/null)"
  if [[ "$out" == *"$3"* ]]; then echo "  ok  $1"; else echo "  FAIL $1: got $out"; FAIL=1; fi
}

write_config 'YOUR_INBOX@example.com'
check 'rejects GET' '{"method":"GET"}' 'Method not allowed'
check 'rejects other origins' '{"method":"POST","server":{"HTTP_ORIGIN":"https://evil.test"},"post":'"$VALID"'}' 'only be sent from the website'
check 'refuses while config has placeholders' '{"method":"POST","server":{"HTTP_ORIGIN":"https://site.test"},"post":'"$VALID"'}' 'not set up yet'

write_config 'owner@test.local'
check 'honeypot pretends success' '{"method":"POST","server":{"HTTP_ORIGIN":"https://site.test"},"post":{"_gotcha":"x"}}' '"success":true'
check 'rejects invalid fields' '{"method":"POST","server":{"HTTP_ORIGIN":"https://site.test"},"post":{"name":"","email":"nope","company":"","staff":"Huge"}}' 'name, email, company, staff'
check 'sends a valid request' '{"method":"POST","server":{"HTTP_ORIGIN":"https://site.test"},"post":'"$VALID"'}' '"success":true'
check 'strips header injection from name' '{"method":"POST","ip":"10.0.0.2","server":{"HTTP_ORIGIN":"https://site.test"},"post":{"name":"Ann\r\nBcc: x@evil.test","email":"ann@corp.test","company":"C","staff":"Under 100"}}' '"success":true'

if grep -q '^Bcc:' "$WORK/mail.txt"; then echo "  FAIL header injection reached the mail headers"; FAIL=1; else echo "  ok  no injected header in sent mail"; fi
if grep -q 'Wants:    Snapshot (€495)' "$WORK/mail.txt"; then echo "  ok  request type is in the email"; else echo "  FAIL request type missing"; FAIL=1; fi
if grep -q 'Reply-To: ann@corp.test' "$WORK/mail.txt"; then echo "  ok  reply-to is the visitor"; else echo "  FAIL reply-to missing"; FAIL=1; fi

[[ $FAIL -eq 0 ]] && echo "All contact handler tests passed" || { echo "Contact handler tests failed"; exit 1; }
