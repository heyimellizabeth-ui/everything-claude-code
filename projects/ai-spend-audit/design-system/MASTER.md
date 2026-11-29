# Design System: AI Spend Audit (working name "Seatcount")

Marketing site for a vendor-neutral AI spend audit sold to finance leaders.
Created with the `unified-design-system` skill. The working name "Seatcount"
is a placeholder; swap it in every HTML file when the real name is chosen.

## 1. Design read

Reading this as: service landing site for CFOs and finance directors at
100 to 1,000-staff companies, with a calm, finance-grade ledger language,
leaning toward the minimal preset.

Preset: minimal, light and dark
Dials: VARIANCE 5 / MOTION 3 / DENSITY 4

The signature is the ledger: monospaced figures, dotted leaders between a
label and an amount, hairline rules. The product (a ranked list of savings
in euros) is what the first screen shows.

## 2. Colour tokens

Defined in `css/tokens.css` with `light-dark()`; `color-scheme: light dark`.

| Token | Light | Dark | Use |
|---|---|---|---|
| --color-bg | #fbfcfb | #0f1312 | page background |
| --color-surface | #f2f5f3 | #161b19 | bands, cards, inputs |
| --color-raised | #fdfefd | #1d2321 | featured offer, result panel |
| --color-text | #141a17 | #e4e9e6 | body text |
| --color-text-muted | #55605a | #9aa59f | secondary text, 4.5:1 on bg and surface |
| --color-border | #dce2de | #2a322f | hairlines, dividers |
| --color-border-strong | #7b8680 | #6b7671 | field edges, 3:1 |
| --color-accent | #1d6b4c | #5cc296 | primary actions, savings figures |
| --color-accent-hover | #155a3f | #78d2aa | primary hover |
| --color-on-accent | #f6faf8 | #0f1312 | text on accent |
| --color-accent-tint | #e3efe9 | #15271f | highlight rows |
| --color-error | #b3261e | #f2867d | form errors |
| --color-focus | = accent | = accent | focus ring |

Green is the single accent and means "money you keep". It is never the only
carrier of meaning: every savings figure has a text label.

## 3. Typography

- Sans: Instrument Sans (400, 500, 600, 700), fallback `ui-sans-serif,
  system-ui, sans-serif`. Headings and body.
- Mono: IBM Plex Mono (400, 500), fallback `ui-monospace, Menlo, monospace`.
  Figures, day labels, small labels. Chosen because its tabular figures read
  as accounting.
- Scale: display `clamp(2.5rem → 4.75rem)`, h2 `clamp(1.875rem → 3rem)`,
  h3 1.125 to 1.25rem, lead 1.125 to 1.3125rem, body 16 to 17px, caption
  14px. Body line-height 1.6, measure 62ch. Headings `text-wrap: balance`.
- All figures `font-variant-numeric: tabular-nums`.

## 4. Spacing, radius, shadow

Spacing 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96; section padding
`clamp(4rem, 2.5rem + 6vw, 8rem)`. Container 1200px.

| Token | Value | Use |
|---|---|---|
| --radius-control | 6px | buttons, inputs |
| --radius-card | 8px | offer cards, panels |
| --radius-pill | 999px | tags only |

No shadows. Edges are 1px hairlines (`--color-border`).
z-index scale: `--z-header: 10`, nothing else.

## 5. Components

Native HTML and CSS variables, no library, no build step.

- Buttons: 48px high, radius-control. Primary filled accent; secondary is
  a 1px border-strong outline. One primary per section. Label "Book a call"
  for every booking CTA.
- Inputs: label above, 48px, 1px border-strong, error text below.
- Cards only for the three offers and the calculator result. Lists stay rows.

## 6. Motion

| Token | Value | Use |
|---|---|---|
| --duration-fast | 150ms | hover, press, focus |
| --duration-medium | 300ms | details open, result update |
| --duration-slow | 500ms | unused |
| --ease-enter | cubic-bezier(0.16, 1, 0.3, 1) | entering |
| --ease-exit | cubic-bezier(0.4, 0, 1, 1) | leaving |

Only colour, border-colour, opacity and transform transition. No entrance
choreography, no loops. Press is `scale(0.96)`. Under
`prefers-reduced-motion` all transitions drop to 0.01ms.

## 7. Pages and navigation

Multi-page, never a one-page site (user preference, 2026-11-29). Header nav:
How it works, Pricing, Calculator, About, plus the "Order a snapshot" button
to `contact.html`. The current page carries `aria-current="page"` and an
accent underline. On phones the nav stays visible as a second header row.
Footer has three link columns: Service, When to call, Company.

## 8. Never do

- A one-page site with in-page anchors as the only navigation.

- Purple, gradients, glow or glass. One accent, flat surfaces.
- Raw hex outside `css/tokens.css`.
- Inline `<script>` or `style=""`: the CSP in each page forbids them.
- Em or en dashes as separators in copy; write "to" for ranges.
- Present the calculator defaults or prices as market data: they are a
  labelled example.
