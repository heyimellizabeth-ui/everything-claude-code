'use strict';

// Standalone library components that can be added to a page layout.
function componentBlocks({ editable, heading, button, esc }) {
  return {
    button: {
      name: 'Button',
      component: 'Button',
      variants: [['primary', 'Primary'], ['secondary', 'Secondary'], ['ghost', 'Ghost']],
      fields: [['primary', 'Label', 'text']],
      defaults: { variant: 'primary', primary: 'Get in touch', primaryTo: 'contact' },
      render(p, i, ctx) {
        return `<div class="component-row${p.variant === 'ghost' ? ' component-ghost' : ''}">${button(ctx, `${i}.primary`, p.primary, p.primaryTo, p.variant === 'primary')}</div>`;
      },
    },
    card: {
      name: 'Card',
      component: 'Card',
      variants: [['content', 'Content'], ['link', 'With a link']],
      fields: [['title', 'Heading', 'text'], ['text', 'Description', 'textarea'], ['primary', 'Link label', 'text']],
      defaults: { variant: 'content', title: 'What we do', text: 'Describe a service or feature here.', primary: 'Learn more', primaryTo: 'services' },
      render(p, i, ctx) {
        const link = p.variant === 'link' ? button(ctx, `${i}.primary`, p.primary, p.primaryTo, false) : '';
        return `<article class="card component-row">${heading(ctx, i, p, 'h2')}${editable(ctx, `${i}.text`, 'p', p.text, ' class="muted"')}${link}</article>`;
      },
    },
    input: {
      name: 'Input',
      component: 'Input',
      variants: [['text', 'Text'], ['email', 'Email'], ['tel', 'Phone'], ['textarea', 'Long text'], ['number', 'Number']],
      fields: [['label', 'Label', 'text']],
      defaults: { variant: 'text', label: 'Name' },
      render(p, i, ctx) {
        const id = `component-input-${i}`;
        const field = p.variant === 'textarea'
          ? `<textarea rows="4" id="${id}"></textarea>`
          : `<input type="${esc(p.variant)}" id="${id}">`;
        return `<div class="field component-row">${editable(ctx, `${i}.label`, 'label', p.label, ` for="${id}"`)}${field}</div>`;
      },
    },
    badge: {
      name: 'Badge',
      component: 'Badge',
      variants: [['neutral', 'Neutral'], ['accent', 'Accent']],
      fields: [['label', 'Text', 'text']],
      defaults: { variant: 'accent', label: 'Available' },
      render(p, i, ctx) {
        const cls = p.variant === 'neutral' ? 'badge quiet' : 'badge';
        return `<div class="component-row">${editable(ctx, `${i}.label`, 'span', p.label, ` class="${cls}"`)}</div>`;
      },
    },
    modal: {
      name: 'Modal',
      component: 'Modal',
      variants: [['dialog', 'Dialog'], ['confirm', 'Confirmation']],
      fields: [['label', 'Trigger label', 'text'], ['title', 'Heading', 'text'], ['text', 'Message', 'textarea']],
      defaults: { variant: 'dialog', label: 'View details', title: 'Project details', text: 'Add information that visitors can open when they need it.' },
      render(p, i, ctx) {
        const id = `component-dialog-${i}`;
        return `<div class="component-row" data-component-modal>
<button type="button" class="btn" data-modal-open aria-haspopup="dialog" aria-controls="${id}">${esc(p.label)}</button>
<dialog id="${id}" class="card component-dialog" aria-labelledby="${id}-title">
${editable(ctx, `${i}.title`, 'h2', p.title, ` id="${id}-title"`)}
${editable(ctx, `${i}.text`, 'p', p.text)}
<form method="dialog" class="component-dialog-actions">
<button type="submit" class="btn" value="close" autofocus>${p.variant === 'confirm' ? 'Cancel' : 'Close'}</button>
${p.variant === 'confirm' ? '<button type="submit" class="btn primary" value="confirm">Confirm</button>' : ''}
</form></dialog></div>`;
      },
    },
    tabs: {
      name: 'Tabs',
      component: 'Tabs',
      variants: [['tabs', 'Tabs'], ['segmented', 'Segmented']],
      fields: [['title', 'Heading', 'text']],
      items: [['label', 'Tab label'], ['text', 'Panel text']],
      defaults: { variant: 'tabs', title: 'Explore our services', items: [
        { label: 'Design', text: 'Start with a visual direction and a page that you can preview.' },
        { label: 'Build', text: 'Turn the approved direction into a responsive site.' },
      ] },
      render(p, i, ctx) {
        const id = `component-tabs-${i}`;
        const items = p.items || [];
        const tabs = items.map((item, j) => `<button type="button" role="tab" id="${id}-tab-${j}" aria-controls="${id}-panel-${j}" aria-selected="${j === 0}"${j === 0 ? '' : ' tabindex="-1"'}>${esc(item.label)}</button>`).join('');
        const panels = items.map((item, j) => `<div role="tabpanel" id="${id}-panel-${j}" aria-labelledby="${id}-tab-${j}" tabindex="0"${j === 0 ? '' : ' hidden'}>${editable(ctx, `${i}.items.${j}.text`, 'p', item.text)}</div>`).join('');
        return `<section class="component-row" data-component-tabs>
${editable(ctx, `${i}.title`, 'h2', p.title, ` id="${id}-title"`)}
${tabs ? `<div class="tabs component-tabs${p.variant === 'segmented' ? ' component-segments' : ''}" role="tablist" aria-labelledby="${id}-title">${tabs}</div>${panels}` : ''}
</section>`;
      },
    },
  };
}

const COMPONENT_BLOCK_CSS = `
.component-row{margin-block:var(--p-space);max-width:36rem}
.component-ghost .btn{background:transparent}
.component-dialog{width:min(36rem,calc(100% - 2rem));max-height:calc(100% - 2rem);color:var(--p-text)}
.component-dialog::backdrop{background:rgb(0 0 0 / .55)}
.component-dialog-actions{display:flex;flex-wrap:wrap;gap:.75rem}
.component-tabs{display:flex;flex-wrap:wrap;max-width:max-content;margin-bottom:.75rem}
.component-tabs button{min-height:44px;overflow-wrap:anywhere;max-width:100%}
.component-segments button{flex:1}
[data-component-tabs] [role=tabpanel]:focus-visible{outline-offset:4px}
`;

const COMPONENT_BLOCK_SCRIPT = `(function(){
  for(const block of document.querySelectorAll('[data-component-modal]')){
    const trigger=block.querySelector('[data-modal-open]');
    const dialog=block.querySelector('dialog');
    trigger.addEventListener('click',()=>dialog.showModal());
  }
  for(const block of document.querySelectorAll('[data-component-tabs]')){
    const tabs=[...block.querySelectorAll('[role=tab]')];
    const panels=[...block.querySelectorAll('[role=tabpanel]')];
    function select(index){
      tabs.forEach((tab,i)=>{
        tab.setAttribute('aria-selected',String(index===i));
        tab.tabIndex=index===i?0:-1;
        panels[i].hidden=index!==i;
      });
    }
    tabs.forEach((tab,index)=>{
      tab.addEventListener('click',()=>select(index));
      tab.addEventListener('keydown',event=>{
        let next;
        if(event.key==='Home')next=0;
        else if(event.key==='End')next=tabs.length-1;
        else if(event.key==='ArrowRight')next=(index+1)%tabs.length;
        else if(event.key==='ArrowLeft')next=(index-1+tabs.length)%tabs.length;
        else return;
        event.preventDefault();
        select(next);
        tabs[next].focus();
      });
    });
  }
})();`;

module.exports = { componentBlocks, COMPONENT_BLOCK_CSS, COMPONENT_BLOCK_SCRIPT };
