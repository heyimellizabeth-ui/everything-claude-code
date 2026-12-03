'use strict';

const { MODES } = require('./engine/studio');

const DRAFT_BLOCK_CSS = `
.library-accordion details { margin-bottom:.5rem; background:var(--p-surface); border:var(--p-bw) solid var(--p-border); border-radius:var(--p-radius); }
.library-accordion summary { min-height:44px; padding:.6rem .75rem; font-weight:600; cursor:pointer; }
.library-accordion details p { margin:0 .75rem .75rem; }
.library-carousel ul { display:flex; gap:.75rem; max-width:62rem; overflow-x:auto; scroll-snap-type:x mandatory; padding:0; margin:0 0 .75rem; list-style:none; }
.library-carousel li { flex:0 0 min(80%, 22rem); scroll-snap-align:start; overflow-wrap:anywhere; }
.library-carousel li p { margin-bottom:0; }
.library-draft-actions { display:flex; gap:.5rem; flex-wrap:wrap; }
.library-carousel [aria-disabled=true] { opacity:.6; cursor:default; }
.library-cookie-panel { max-width:32rem; }
.library-cookie .btn { flex:1; }
.library-cookie [hidden] { display:none; }
.library-cookie [role=status]:empty { margin:0; }
.library-theme { display:grid; gap:.4rem; max-width:22rem; }
.library-theme select { width:100%; min-height:44px; padding:0 .75rem; border:var(--p-bw) solid var(--p-border); border-radius:var(--p-radius); background:var(--p-surface); color:var(--p-text); font:inherit; }
`;

const DRAFT_BLOCK_SCRIPT = `(function () {
  document.querySelectorAll('[data-studio-carousel]').forEach(carousel => {
    const track = carousel.querySelector('ul');
    const previous = carousel.querySelector('[data-slide-previous]');
    const next = carousel.querySelector('[data-slide-next]');
    if (!previous || !next) return;

    function updateButtons() {
      previous.setAttribute('aria-disabled', String(track.scrollLeft < 1));
      next.setAttribute('aria-disabled', String(track.scrollWidth - track.clientWidth - track.scrollLeft < 1));
    }

    function move(button, direction) {
      if (button.getAttribute('aria-disabled') === 'true') return;
      const [first, second] = track.children;
      track.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft) });
    }

    previous.addEventListener('click', () => move(previous, -1));
    next.addEventListener('click', () => move(next, 1));
    track.addEventListener('scroll', updateButtons, { passive: true });
    window.addEventListener('resize', updateButtons);
    updateButtons();
  });

  document.querySelectorAll('[data-studio-cookie]').forEach(banner => {
    const choices = banner.querySelector('[data-cookie-choices]');
    const status = banner.querySelector('[role=status]');
    const reset = banner.querySelector('[data-cookie-reset]');

    choices.querySelectorAll('[data-cookie-choice]').forEach(button => {
      button.addEventListener('click', event => {
        if (event.target.closest('[data-edit]')) return;
        choices.hidden = true;
        status.textContent = button.dataset.cookieChoice;
        reset.hidden = false;
        reset.focus();
      });
    });

    reset.addEventListener('click', () => {
      choices.hidden = false;
      status.textContent = '';
      reset.hidden = true;
      choices.querySelector('button').focus();
    });
  });

  const themeControls = document.querySelectorAll('[data-studio-theme] select');
  themeControls.forEach(control => {
    control.addEventListener('change', () => {
      if (control.value) document.documentElement.dataset.theme = control.value;
      else delete document.documentElement.dataset.theme;
      themeControls.forEach(other => { other.value = control.value; });
    });
  });
})();`;

function draftBlocks({ editable, heading }) {
  const themeOptions = [['', 'Studio theme'], ['system', 'System'], ...MODES]
    .map(([id, label]) => `<option value="${id}">${label}</option>`).join('');

  return {
    accordion: {
      name: 'Accordion',
      component: 'Accordion',
      variants: [['faq', 'One answer open'], ['specs', 'Independent sections']],
      fields: [['title', 'Heading', 'text']],
      items: [['title', 'Question'], ['text', 'Answer']],
      defaults: { variant: 'faq', title: 'Frequently asked questions', items: [
        { title: 'What is included in a site review?', text: 'We check navigation, readability, and the path to your main action.' },
        { title: 'How will I receive the findings?', text: 'You’ll get annotated screenshots and a list of changes in priority order.' },
      ] },
      render(p, i, ctx) {
        const group = p.variant === 'faq' ? ` name="accordion-${i}"` : '';
        const items = (p.items || []).map((item, j) => `<details${group}><summary>${editable(ctx, `${i}.items.${j}.title`, 'span', item.title)}</summary>${editable(ctx, `${i}.items.${j}.text`, 'p', item.text, ' class="muted"')}</details>`).join('');
        return `<section class="section narrow library-accordion" data-studio-accordion>${heading(ctx, i, p, ctx.first ? 'h1' : 'h2')}${items}</section>`;
      },
    },
    carousel: {
      name: 'Carousel',
      component: 'Carousel',
      variants: [['cards', 'Scrollable cards']],
      fields: [['title', 'Heading', 'text']],
      items: [['title', 'Slide title'], ['text', 'Slide text']],
      defaults: { variant: 'cards', title: 'Project stages', items: [
        { title: 'Website review', text: 'Find where visitors get stuck.' },
        { title: 'Design direction', text: 'Test layout, colour, and type.' },
        { title: 'Build handoff', text: 'Share the components and tokens.' },
      ] },
      render(p, i, ctx) {
        const items = (p.items || []).map((item, j) => `<li class="card">${editable(ctx, `${i}.items.${j}.title`, 'h3', item.title)}${editable(ctx, `${i}.items.${j}.text`, 'p', item.text, ' class="muted"')}</li>`).join('');
        const trackId = `slides-${i}`;
        const controls = (p.items || []).length > 1 ? `<div class="library-draft-actions"><button class="btn" type="button" data-slide-previous aria-label="Previous slide" aria-controls="${trackId}" aria-disabled="true">Previous</button><button class="btn" type="button" data-slide-next aria-label="Next slide" aria-controls="${trackId}">Next</button></div>` : '';
        return `<section class="section library-carousel" data-studio-carousel>${heading(ctx, i, p, ctx.first ? 'h1' : 'h2')}<ul id="${trackId}" aria-label="Slides" tabindex="0">${items}</ul>${controls}</section>`;
      },
    },
    cookieBanner: {
      name: 'Cookie banner',
      component: 'Cookie banner',
      variants: [['panel', 'Panel'], ['bar', 'Full-width bar']],
      fields: [['title', 'Heading', 'text'], ['text', 'Message', 'textarea'], ['accept', 'Accept label', 'text'], ['decline', 'Decline label', 'text']],
      defaults: { variant: 'panel', title: 'Optional analytics cookies', text: 'Allow analytics to help us understand how the site is used.', accept: 'Accept', decline: 'Decline' },
      render(p, i, ctx) {
        return `<section class="section library-cookie${p.variant === 'panel' ? ' library-cookie-panel' : ''}" data-studio-cookie>
<div class="card" data-cookie-choices>${heading(ctx, i, p, ctx.first ? 'h1' : 'h2')}${editable(ctx, `${i}.text`, 'p', p.text, ' class="muted"')}
<div class="library-draft-actions"><button class="btn" type="button" data-cookie-choice="Accepted in this demo.">${editable(ctx, `${i}.accept`, 'span', p.accept)}</button><button class="btn" type="button" data-cookie-choice="Declined in this demo.">${editable(ctx, `${i}.decline`, 'span', p.decline)}</button></div></div>
<p class="muted" role="status"></p><button class="btn" type="button" data-cookie-reset hidden>Reset demo</button></section>`;
      },
    },
    themeToggle: {
      name: 'Theme toggle',
      component: 'Theme toggle',
      variants: [['select', 'Theme menu']],
      fields: [['label', 'Control label', 'text']],
      defaults: { variant: 'select', label: 'Theme' },
      render(p, i, ctx) {
        const id = `page-theme-${i}`;
        return `<section class="section library-theme" data-studio-theme>${editable(ctx, `${i}.label`, 'label', p.label, ` for="${id}"`)}<select id="${id}">${themeOptions}</select></section>`;
      },
    },
  };
}

module.exports = { draftBlocks, DRAFT_BLOCK_CSS, DRAFT_BLOCK_SCRIPT };
