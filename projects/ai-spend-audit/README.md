# AI Spend Audit site (working name "Seatcount")

Static marketing site for a vendor-neutral, fixed-price AI spend audit sold to
CFOs at companies with 100 to 1,000 staff. Built from the AI Spend Audit
Playbook and the Down-Market Opportunity Scan (opportunity 02).

No build step: open `index.html` in a browser, or upload the folder to any
static host.

## Files

| Path | What it is |
|---|---|
| `index.html` | The one-page site: hero, evidence, six leaks, pricing, 10-day process, calculator, comparison, FAQ, contact |
| `renewal.html`, `ai-bill-spike.html`, `ai-roi.html` | Landing pages for the three buying moments, each with a "not for you if" list |
| `contact.php`, `contact-config.php` | Form handler (Hostinger PHP mail) and its two email addresses |
| `robots.txt` | Crawl rules; add a `Sitemap:` line once the domain is live |
| `privacy.html` | Draft privacy notice (replace before launch) |
| `404.html` | Not-found page |
| `css/tokens.css` | All colours, sizes and durations, light and dark |
| `css/site.css` | Layout and components, tokens only |
| `js/calc.js` | Pure savings maths, shared with the tests |
| `js/calculator.js`, `js/form.js` | Calculator wiring, contact form validation and submit |
| `design-system/MASTER.md` | The design rules for this site |
| `tests/calc.test.js` | `node projects/ai-spend-audit/tests/calc.test.js` |

## Before launch

1. **Name.** Replace "Seatcount" in every HTML file and `favicon.svg`.
   Fill the about section and the `KvK [number], [business address]` line in
   the footer of `index.html`.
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
