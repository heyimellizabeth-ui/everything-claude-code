<?php
// Contact form handler for Hostinger (PHP mail). Settings in contact-config.php.
declare(strict_types=1);

const STAFF_OPTIONS = ['Under 100', '100 to 300', '300 to 1,000', 'Over 1,000'];
const RENEWAL_OPTIONS = ['Not sure', 'Within 90 days', '3 to 6 months', 'Later'];
const INTEREST_OPTIONS = ['Snapshot (€495)', 'Full audit', 'Monthly spend desk', 'Book a call'];

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function respond(bool $ok, string $message, int $status, bool $wantsJson): void
{
    http_response_code($status);
    if ($wantsJson) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['success' => $ok, 'message' => $message]);
    } else {
        // No-JavaScript fallback: back to the form with a status flag.
        header('Location: contact.html?sent=' . ($ok ? '1' : '0') . '#contact', true, 303);
    }
    exit;
}

function clean(string $value, int $max): string
{
    $value = trim(str_replace(["\r", "\n", "\0"], ' ', $value));
    return mb_substr($value, 0, $max);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(false, 'Method not allowed.', 405, $wantsJson);
}

// Same-origin check: the form only posts from this site.
$host = $_SERVER['HTTP_HOST'] ?? '';
$origin = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
if ($origin === '' || parse_url($origin, PHP_URL_HOST) !== $host) {
    respond(false, 'This form can only be sent from the website.', 403, $wantsJson);
}

$config = require __DIR__ . '/contact-config.php';
if (str_contains($config['to'], 'YOUR_') || str_contains($config['from'], 'YOUR_')) {
    error_log('[contact] contact-config.php still has placeholder addresses');
    respond(false, 'The form is not set up yet. Please email us instead.', 503, $wantsJson);
}

// Honeypot: bots fill hidden fields. Pretend success, send nothing.
if (($_POST['_gotcha'] ?? '') !== '') {
    respond(true, 'Thanks. We will reply within one working day.', 200, $wantsJson);
}

// Rate limit per IP, stored as hashed counters in the system temp folder.
$ipHash = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . __DIR__);
$rateFile = sys_get_temp_dir() . '/contact_rl_' . $ipHash;
$now = time();
$recent = [];
if (is_readable($rateFile)) {
    $stored = json_decode((string) file_get_contents($rateFile), true);
    $recent = array_values(array_filter(is_array($stored) ? $stored : [], fn($t) => is_int($t) && $t > $now - 3600));
}
if (count($recent) >= (int) $config['rate_limit_per_hour']) {
    respond(false, 'Too many messages from this connection. Please try again in an hour.', 429, $wantsJson);
}

$name = clean((string) ($_POST['name'] ?? ''), 120);
$email = clean((string) ($_POST['email'] ?? ''), 254);
$company = clean((string) ($_POST['company'] ?? ''), 160);
$staff = (string) ($_POST['staff'] ?? '');
$renewal = (string) ($_POST['renewal'] ?? 'Not sure');
$interest = (string) ($_POST['interest'] ?? 'Book a call');
$message = mb_substr(trim(str_replace("\0", '', (string) ($_POST['message'] ?? ''))), 0, 2000);

$errors = [];
if ($name === '') $errors[] = 'name';
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $errors[] = 'email';
if ($company === '') $errors[] = 'company';
if (!in_array($staff, STAFF_OPTIONS, true)) $errors[] = 'staff';
if (!in_array($renewal, RENEWAL_OPTIONS, true)) $renewal = 'Not sure';
if (!in_array($interest, INTEREST_OPTIONS, true)) $interest = 'Book a call';
if ($errors) {
    respond(false, 'Please check these fields: ' . implode(', ', $errors) . '.', 422, $wantsJson);
}

$body = "New request from the website\n\n"
    . "Wants:    {$interest}\n"
    . "Name:     {$name}\n"
    . "Email:    {$email}\n"
    . "Company:  {$company}\n"
    . "Staff:    {$staff}\n"
    . "Renewal:  {$renewal}\n\n"
    . "Message:\n" . ($message !== '' ? $message : '(none)') . "\n";

$headers = [
    'From' => $config['from'],
    'Reply-To' => $email,
    'Content-Type' => 'text/plain; charset=UTF-8',
    'X-Mailer' => 'site-contact',
];
$subject = $config['subject_prefix'] . ': ' . $interest . ', ' . $company;
$sent = mail($config['to'], '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers);

if (!$sent) {
    error_log('[contact] mail() returned false');
    respond(false, 'Your message did not send. Please try again later.', 500, $wantsJson);
}

$recent[] = $now;
@file_put_contents($rateFile, json_encode($recent), LOCK_EX);
respond(true, 'Thanks. We will reply within one working day.', 200, $wantsJson);
