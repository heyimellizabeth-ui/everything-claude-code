'use strict';
// Sample site for the dashboard preview: four real pages built from the studio tokens.
// Pure functions (state in, HTML out) so the browser and the tests share them.
const { FONTS } = require('./engine/data');
const studio = require('./engine/studio');

const PAGES = [
  { id: 'home', name: 'Home' },
  { id: 'about', name: 'About' },
  { id: 'services', name: 'Services' },
  { id: 'contact', name: 'Contact' },
];

// Lizzy's house accent. Rule C10: a purple accent chosen in MASTER.md is not slop.
const HOUSE_ACCENT = '#7c3aed';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function gateChecks(eng, S) {
  const t = studio.tokens(eng, S);
  return studio.checks(eng, S, t).map(c => (c.id === 'slop' && S.accent.toLowerCase() === HOUSE_ACCENT
    ? Object.assign({}, c, { state: 'ok', detail: 'Deliberate purple accent (rule C10)' })
    : c));
}

function flag(checks, id, rule) {
  const c = checks.find(x => x.id === id);
  if (!c || c.state === 'ok') return '';
  return ` data-gate="${esc(`${c.name}: ${c.detail} (${rule})`)}"`;
}

function nav(page, name, g) {
  const links = PAGES.map(p => `<li><a href="#${p.id}" data-page="${p.id}"${p.id === page ? ' aria-current="page"' + flag(g, 'link', 'C5') : ''}>${p.name}</a></li>`).join('');
  return `<header class="site-header"><a class="logo" href="#home" data-page="home">${esc(name)}</a>
<nav aria-label="Main"><ul class="nav-inline">${links}</ul>
<details class="nav-mobile"><summary>Menu</summary><ul>${links}</ul></details></nav>
<a class="btn primary" href="#contact" data-page="contact"${flag(g, 'button', 'C5')}>Get in touch</a></header>`;
}

function footer(name, g = []) {
  const links = PAGES.map((p, i) => `<li><a href="#${p.id}" data-page="${p.id}"${i === 0 ? flag(g, 'link', 'C5') : ''}>${p.name}</a></li>`).join('');
  return `<footer class="site-footer"><div><strong>${esc(name)}</strong><p class="muted">Keizersgracht 1, Amsterdam<br>hello@example.com</p></div>
<ul>${links}</ul><p class="muted legal">Sample content for the design preview.</p></footer>`;
}

const BODY = {
  home: (name, g) => `<section class="hero"><div class="hero-copy"><h1>Websites that feel made for you</h1>
<p class="lead${g.some(c => c.id === 'muted' && c.state !== 'ok') ? ' gate-muted' : ''}">${esc(name)} designs and builds multi-page sites for small studios, shops and venues.</p>
<div class="ctas"><a class="btn primary" href="#contact" data-page="contact"${flag(g, 'button', 'C5')}>Book a call</a><a class="btn" href="#services" data-page="services">See services</a></div></div>
<div class="hero-art" role="img" aria-label="Placeholder for a project photo">Project photo</div></section>
<section class="section"><h2>What we do</h2><div class="cards">
<article class="card"><span class="badge">Design</span><h3>Brand and layout</h3><p class="muted">A look that fits your business, set down in one design file.</p></article>
<article class="card"><span class="badge">Build</span><h3>Fast, accessible pages</h3><p class="muted">Real pages with real navigation, tested on a slow phone.</p></article>
<article class="card"><span class="badge">Care</span><h3>Updates after launch</h3><p class="muted">Small changes each month so the site stays current.</p></article>
</div></section>`,
  about: name => `<section class="section narrow"><h1>About ${esc(name)}</h1>
<p>We are a small studio. Every site starts with a short design read, then one design file that every page follows.</p>
<p class="muted">We keep things plain: clear words, readable type and pages that work without a fast connection.</p>
<h2>How a project runs</h2><ol class="steps"><li><strong>Talk.</strong> One call about what you need.</li><li><strong>Design.</strong> A preview you can click through.</li><li><strong>Build and launch.</strong> Checked on phones before it goes live.</li></ol></section>`,
  services: () => `<section class="section"><h1>Services</h1>
<div class="tabs" role="tablist" aria-label="Service type"><button role="tab" aria-selected="true" type="button">Websites</button><button role="tab" aria-selected="false" type="button">Care plans</button></div>
<table><thead><tr><th scope="col">Package</th><th scope="col">Pages</th><th scope="col">Timeline</th><th scope="col">Status</th></tr></thead>
<tbody><tr><td>Starter</td><td class="num">4</td><td>3 weeks</td><td><span class="badge">Open</span></td></tr>
<tr><td>Studio</td><td class="num">8</td><td>6 weeks</td><td><span class="badge">Open</span></td></tr>
<tr><td>Custom</td><td class="num">12+</td><td>On request</td><td><span class="badge quiet">Waitlist</span></td></tr></tbody></table></section>`,
  contact: (name, g) => `<section class="section narrow"><h1>Contact</h1><p class="muted">Tell us a little about your project. We reply within two working days.</p>
<form class="form" onsubmit="return false"><div class="field"><label for="f-name">Name</label><input id="f-name" autocomplete="name"></div>
<div class="field"><label for="f-email">Email</label><input id="f-email" type="email" aria-invalid="true" aria-describedby="f-email-err" value="lizzy@">
<p class="error" id="f-email-err">This email is missing the part after @. Add your domain, like name@studio.nl.</p></div>
<div class="field"><label for="f-msg">Message</label><textarea id="f-msg" rows="4"></textarea><p class="help muted">A few lines is enough.</p></div>
<button class="btn primary" type="submit"${flag(g, 'button', 'C5')}>Send message</button></form></section>`,
};

function siteCss(S) {
  return `*{box-sizing:border-box}html{color-scheme:${S.mode}}body{margin:0;background:var(--p-bg);color:var(--p-text);font:1rem/1.6 var(--p-body)}
h1,h2,h3{font-family:var(--p-display);font-weight:var(--p-dw);letter-spacing:var(--p-track);text-transform:var(--p-case);line-height:1.15;text-wrap:balance;margin:0 0 .5em}
h1{font-size:var(--p-h)}h2{font-size:1.5rem}h3{font-size:1.15rem}p{margin:0 0 1em;max-width:62ch}.muted{color:var(--p-muted)}
a{color:var(--p-accent)}:focus-visible{outline:2px solid var(--p-accent);outline-offset:2px}
.site-header{display:flex;align-items:center;gap:1.5rem;padding:1rem clamp(1rem,4vw,3rem);border-bottom:var(--p-bw) solid var(--p-border);background:var(--p-surface)}
.logo{font-family:var(--p-display);font-weight:var(--p-dw);color:var(--p-text);text-decoration:none;font-size:1.15rem}
nav{margin-left:auto}nav ul{list-style:none;margin:0;padding:0;display:flex;gap:1.25rem}nav a{color:var(--p-text);text-decoration:none;padding:.5rem 0;display:inline-block}
nav a[aria-current=page]{color:var(--p-accent);font-weight:600;text-decoration:underline;text-underline-offset:.35em}
.nav-mobile{display:none}.nav-mobile summary{cursor:pointer;min-height:44px;display:flex;align-items:center}
.nav-mobile ul{flex-direction:column;position:absolute;right:1rem;background:var(--p-surface);border:var(--p-bw) solid var(--p-border);border-radius:var(--p-radius);padding:.75rem 1rem;z-index:2}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 1.25rem;border-radius:min(var(--p-radius),999px);border:var(--p-bw) solid var(--p-border);background:var(--p-surface);color:var(--p-text);font:600 1rem var(--p-body);text-decoration:none;cursor:pointer;transition:background-color var(--p-dur),box-shadow var(--p-dur)}
.btn.primary{background:var(--p-accent);border-color:var(--p-accent);color:var(--p-on-accent)}
@media (hover:hover){.btn:hover{box-shadow:var(--p-shadow)}}
main{padding:0 clamp(1rem,4vw,3rem)}.section{padding:calc(var(--p-space)*2.5) 0}.narrow{max-width:46rem}
.hero{display:grid;grid-template-columns:var(--p-hero-cols);gap:2rem;align-items:center;padding:calc(var(--p-space)*3) 0;text-align:var(--p-align)}
.hero p{margin-inline:var(--p-pmargin)}.ctas{display:flex;gap:.75rem;flex-wrap:wrap;justify-content:var(--p-justify)}
.hero-art{aspect-ratio:4/3;border-radius:var(--p-radius);background:var(--p-surface);border:var(--p-bw) dashed var(--p-border);display:grid;place-items:center;color:var(--p-muted)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:var(--p-space)}
.card{background:var(--p-surface);border:var(--p-bw) solid var(--p-border);border-radius:var(--p-radius);padding:calc(var(--p-space)*1.25);box-shadow:var(--p-shadow)}
.badge{display:inline-block;font-size:.875rem;font-weight:600;padding:.15rem .6rem;border-radius:999px;background:var(--p-accent);color:var(--p-on-accent);margin-bottom:.75rem}
.badge.quiet{background:var(--p-border);color:var(--p-text)}
.steps{padding-left:1.25rem}.steps li{margin-bottom:.5rem}
.tabs{display:inline-flex;gap:.25rem;border:var(--p-bw) solid var(--p-border);border-radius:var(--p-radius);padding:.25rem;margin-bottom:1.5rem}
.tabs button{min-height:40px;padding:0 1rem;border:0;border-radius:calc(var(--p-radius) - 4px);background:none;color:var(--p-text);font:inherit;cursor:pointer}
.tabs [aria-selected=true]{background:var(--p-accent);color:var(--p-on-accent);font-weight:600}
table{width:100%;border-collapse:collapse;background:var(--p-surface)}th,td{text-align:left;padding:.75rem;border-bottom:1px solid var(--p-border)}td.num{font-variant-numeric:tabular-nums}
.form{display:grid;gap:1.25rem}.field{display:grid;gap:.35rem}label{font-weight:600}
input,textarea{font:inherit;font-size:1rem;min-height:44px;padding:.6rem .75rem;border:var(--p-bw) solid var(--p-border);border-radius:min(var(--p-radius),12px);background:var(--p-surface);color:var(--p-text)}
[aria-invalid=true]{border-color:#c62828}.error{color:#c62828;margin:0;font-size:.95rem}.help{margin:0;font-size:.95rem}
.site-footer{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:2rem;padding:2.5rem clamp(1rem,4vw,3rem);margin-top:3rem;border-top:var(--p-bw) solid var(--p-border);background:var(--p-surface)}
.site-footer ul{list-style:none;padding:0;margin:0;display:grid;gap:.25rem}.legal{grid-column:1/-1;font-size:.95rem}
@media (max-width:767px){.nav-inline{display:none}.nav-mobile{display:block}.site-header .btn{display:none}.hero{grid-template-columns:minmax(0,1fr);text-align:left}.hero p{margin-inline:0}.ctas{justify-content:flex-start}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
body.show-gate [data-gate]{outline:3px dashed #d32f2f;outline-offset:3px;position:relative}
body.show-gate [data-gate]::after{content:attr(data-gate);position:absolute;left:0;top:calc(100% + 6px);z-index:5;width:max-content;max-width:16rem;padding:.3rem .5rem;font:600 .75rem/1.3 system-ui,sans-serif;text-transform:none;letter-spacing:0;color:#fff;background:#b71c1c;border-radius:4px}
body.show-gate .gate-muted{outline:3px dashed #ef6c00;outline-offset:3px}`;
}

function sampleSite(eng, S, page, opts = {}) {
  const p = PAGES.some(x => x.id === page) ? page : 'home';
  const t = studio.tokens(eng, S);
  const f = FONTS.find(x => x.id === S.font) || FONTS[0];
  const vars = studio.previewVars(S, t, f);
  const style = Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';');
  const g = gateChecks(eng, S);
  const name = S.project || 'Sample studio';
  const title = PAGES.find(x => x.id === p).name;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${esc(name)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${f.gf}&display=swap">
<style>:root{${style}}${siteCss(S)}</style></head>
<body class="${opts.showGate ? 'show-gate' : ''}">${nav(p, name, g)}<main>${BODY[p](name, g)}</main>${footer(name, g)}
<script>document.addEventListener('click',function(e){var a=e.target.closest('[data-page]');if(a){e.preventDefault();parent.postMessage({studioPage:a.getAttribute('data-page')},'*');}});</script>
</body></html>`;
}

const SNIPPETS = {
  Button: g => `<div class="ctas" style="justify-content:flex-start"><button class="btn primary" type="button"${flag(g, 'button', 'C5')}>Book a call</button><button class="btn" type="button">See services</button></div>`,
  Input: () => BODY.contact('', []).match(/<div class="field">[\s\S]*?<\/div>/)[0],
  Form: g => BODY.contact('', g).replace(/^[\s\S]*?(<form)/, '$1').replace('</section>', ''),
  Card: () => '<article class="card" style="max-width:20rem"><span class="badge">Design</span><h3>Brand and layout</h3><p class="muted">A look that fits your business.</p></article>',
  Navigation: (g, name) => nav('home', name, g).replace(/<a class="btn[\s\S]*?<\/a><\/header>/, '</header>'),
  Header: (g, name) => nav('home', name, g),
  Footer: (g, name) => footer(name, g),
  Hero: (g, name) => BODY.home(name, g).split('<section class="section">')[0],
  Modal: () => '<div class="card" role="dialog" aria-labelledby="m-t" style="max-width:24rem"><h3 id="m-t">Send this message?</h3><p class="muted">We reply within two working days.</p><div class="ctas" style="justify-content:flex-start"><button class="btn primary" type="button">Send</button><button class="btn" type="button">Cancel</button></div></div>',
  Table: () => BODY.services().replace(/^[\s\S]*?(<table)/, '$1').replace('</section>', ''),
  Badge: () => '<p><span class="badge">Open</span> <span class="badge quiet">Waitlist</span></p>',
  Tabs: () => BODY.services().match(/<div class="tabs"[\s\S]*?<\/div>/)[0],
};

function componentPreview(eng, S, name, opts = {}) {
  const t = studio.tokens(eng, S);
  const f = FONTS.find(x => x.id === S.font) || FONTS[0];
  const style = Object.entries(studio.previewVars(S, t, f)).map(([k, v]) => `${k}:${v}`).join(';');
  const g = gateChecks(eng, S);
  const snippet = SNIPPETS[name] ? SNIPPETS[name](g, S.project || 'Sample studio') : '<p class="muted">No live preview for this component yet.</p>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${f.gf}&display=swap"><style>:root{${style}}${siteCss(S)}body{padding:1.25rem}.site-footer{margin-top:0}</style></head>
<body class="${opts.showGate ? 'show-gate' : ''}">${snippet}</body></html>`;
}

module.exports = { PAGES, HOUSE_ACCENT, sampleSite, componentPreview, gateChecks, esc, SNIPPETS };
