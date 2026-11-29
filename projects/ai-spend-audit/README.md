# AI Spend Audit site (working name "Seatcount")

Static marketing site for a vendor-neutral, fixed-price AI spend audit sold to
CFOs at companies with 100 to 1,000 staff. Built from the AI Spend Audit
Playbook and the Down-Market Opportunity Scan (opportunity 02).

No build step: open `index.html` in a browser, or upload the folder to any
static host.

## Files

| Path | What it is |
|---|---|
| `index.html` | Home: hero ledger, evidence, the three buying moments, leak preview, snapshot offer |
| `how-it-works.html` | The six leaks and the 10-day schedule |
| `pricing.html` | Snapshot, audit and spend desk, plus FAQ |
| `calculator.html` | Savings calculator and its method |
| `about.html` | Who runs the audit, and the independence comparison |
| `contact.html` | Order and enquiry form |
| `renewal.html`, `ai-bill-spike.html`, `ai-roi.html` | Landing pages for the three buying moments |
| `privacy.html`, `404.html` | Draft privacy notice, not-found page |
| `contact.php`, `contact-config.php` | Form handler (Hostinger PHP mail) and its two email addresses |
| `robots.txt` | Crawl rules; add a `Sitemap:` line once the domain is live |
| `css/tokens.css`, `css/site.css` | Tokens and styles, shared by every page |
| `js/calc.js`, `js/calculator.js`, `js/form.js` | Calculator maths and wiring, form validation |
| `design-system/` | `MASTER.md` rules and `PREFERENCES.md` log |
| `tests/` | `node tests/calc.test.js`, `bash tests/contact.test.sh` |

The site is multi-page by choice (see `design-system/PREFERENCES.md`). Header
and footer are repeated in each HTML file; change them in every page.

## Before launch

1. **Name.** Replace "Seatcount" in every HTML file and `favicon.svg`.
   Fill the about section in `about.html`, and the
   `KvK [number], [business address]` line in every page footer.
2. **Form.** The form posts to `contact.php`, which emails you through
   Hostinger. Edit `contact-config.php`: `to` is your inbox, `from` must be
   a mailbox on your own domain (create it under Hostinger > Emails). Until
   both are set, the form tells visitors it is not set up yet. Send yourself
   a test message after uploading. Tests: `bash tests/contact.test.sh`.
3. **Prices.** The offer prices and the calculator's example values come from
   the playbook's starting assumptions. Set your real prices after the pilots;
   if you change the calculator defaults, update the hero ledger and
   `EXAMPLE_INPUT` in `js/calc.js` so the test still matches.
4. **Seat prices.** The calculator's €/seat values are placeholders. Check
   current list prices.
5. **Privacy notice.** Replace the draft text in `privacy.html` with your own.
6. **Headers.** The pages set a CSP in a `<meta>` tag. On the host, also send
   `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
   `X-Frame-Options: DENY` (or `frame-ancestors 'none'`) and
   `Referrer-Policy`, which a meta tag cannot set. Point the host's 404 at
   `404.html`.
7. **Domain.** Add `canonical`, `og:url` and an `og:image` once the domain
   exists.
