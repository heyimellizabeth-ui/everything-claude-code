/* Contact form: validate on blur and submit, then post to Formspree. */
(function () {
  'use strict';

  const PLACEHOLDER_ID = 'YOUR_FORM_ID';
  const form = document.getElementById('contact-form');
  const status = document.getElementById('contact-status');
  if (!form || !status) return;

  const MESSAGES = {
    name: 'Enter your name so we know who to reply to.',
    email: 'Enter a work email address, for example name@company.com.',
    company: 'Enter your company name.',
    staff: 'Choose roughly how many staff you have.',
  };

  function errorNode(field) {
    return document.getElementById(`${field.id}-error`);
  }

  function validate(field) {
    if (!MESSAGES[field.name]) return true;
    const node = errorNode(field);
    const trimmed = field.value.trim();
    const isValid = trimmed.length > 0 && field.checkValidity();
    if (isValid) {
      field.removeAttribute('aria-invalid');
      if (node) { node.hidden = true; node.textContent = ''; }
    } else {
      field.setAttribute('aria-invalid', 'true');
      if (node) { node.hidden = false; node.textContent = MESSAGES[field.name]; }
    }
    return isValid;
  }

  function setStatus(text, state) {
    status.textContent = text;
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
  }

  const fields = Array.from(form.querySelectorAll('[required]'));
  fields.forEach((field) => {
    field.addEventListener('blur', () => validate(field));
    field.addEventListener('input', () => {
      if (field.getAttribute('aria-invalid') === 'true') validate(field);
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const results = fields.map((field) => ({ field, ok: validate(field) }));
    const firstInvalid = results.find((r) => !r.ok);
    if (firstInvalid) {
      firstInvalid.field.focus();
      setStatus('Please fix the highlighted fields.', 'error');
      return;
    }

    const honeypot = form.elements.namedItem('_gotcha');
    if (honeypot && honeypot.value) {
      form.reset();
      setStatus('Thanks. We will reply within one working day.', 'ok');
      return;
    }

    if (form.action.includes(PLACEHOLDER_ID)) {
      setStatus('This form is not connected yet. Add your Formspree form ID in index.html.', 'error');
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus('Sending...', null);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
      form.reset();
      setStatus('Thanks. We will reply within one working day.', 'ok');
    } catch (err) {
      setStatus('Your message did not send. Check your connection and try again.', 'error');
    } finally {
      button.disabled = false;
    }
  });
})();
