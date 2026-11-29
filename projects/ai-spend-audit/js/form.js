/* Contact form: validate on blur and submit, then post to contact.php. */
(function () {
  'use strict';

  const SUCCESS = 'Thanks. We will reply within one working day.';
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

  // No-JavaScript fallback lands back here with ?sent=1 or ?sent=0.
  const sent = new URLSearchParams(window.location.search).get('sent');
  if (sent === '1') setStatus(SUCCESS, 'ok');
  if (sent === '0') setStatus('Your message did not send. Please check the fields and try again.', 'error');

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
      setStatus(SUCCESS, 'ok');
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
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setStatus(data.message || 'Your message did not send. Please try again later.', 'error');
        return;
      }
      form.reset();
      setStatus(SUCCESS, 'ok');
    } catch (err) {
      setStatus('Your message did not send. Check your connection and try again.', 'error');
    } finally {
      button.disabled = false;
    }
  });
})();
