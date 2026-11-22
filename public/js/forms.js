// forms.js - small helpers for forms: client-side validation rules, the green tick,
// the shake on errors and the show/hide password button.
// (Floating labels are pure CSS: see .field in css/pages.css.)
// The server validates everything again, so these checks are only for a better experience.

const Rules = {
  name: (v) => (v.trim().length >= 2 && v.trim().length <= 60 ? '' : 'Enter your full name (2-60 characters)'),
  email: (v) => (/^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Enter a valid email address'),
  password: (v) => {
    if (v.length < 8) return 'Use at least 8 characters';
    if (!/[A-Za-z]/.test(v) || !/[0-9]/.test(v)) return 'Use at least one letter and one number';
    return '';
  },
  loginPassword: (v) => (v ? '' : 'Enter your password'),
  address: (v) => (v.trim().length >= 10 ? '' : 'Enter the full delivery address (10+ characters)'),
  phone: (v) => (v.trim() === '' || /^[0-9+\-\s]{7,15}$/.test(v.trim()) ? '' : 'Phone number looks wrong'),
  comment: (v) => (v.trim().length >= 3 ? '' : 'Write at least 3 characters'),
};

// Check one input. Shows the message / tick and returns true when valid.
function checkField(input, rule) {
  const box = input.closest('.field');
  const message = rule(input.value);
  if (box) {
    box.classList.toggle('invalid', message !== '');
    box.classList.toggle('valid', message === '' && input.value.trim() !== '');
    const small = box.querySelector('.err');
    if (small) small.textContent = message;
  }
  return message === '';
}

// Validate when the person leaves the field, and keep re-checking while typing once it was wrong
function liveValidate(input, rule) {
  input.addEventListener('blur', () => {
    if (input.value !== '' || input.closest('.field').classList.contains('invalid')) checkField(input, rule);
  });
  input.addEventListener('input', () => {
    const box = input.closest('.field');
    if (box.classList.contains('invalid') || box.classList.contains('valid')) checkField(input, rule);
  });
}

// Check a list of [input, rule] pairs. The first wrong field shakes and gets focus.
function validateAll(pairs) {
  let firstBad = null;
  for (const [input, rule] of pairs) {
    if (!checkField(input, rule) && !firstBad) firstBad = input;
  }
  if (firstBad) {
    Fx.shake(firstBad.closest('.field'));
    firstBad.focus();
    return false;
  }
  return true;
}

// Clear the ticks and errors of a form
function resetFields(form) {
  form.querySelectorAll('.field').forEach((f) => f.classList.remove('valid', 'invalid'));
  form.querySelectorAll('.err').forEach((s) => (s.textContent = ''));
}

// Eye button: show / hide the password
const EYE =
  '<svg viewBox="0 0 24 24"><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF =
  '<svg viewBox="0 0 24 24"><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>';
document.querySelectorAll('.eye').forEach((button) => {
  button.innerHTML = EYE;
  button.onclick = () => {
    const input = button.parentElement.querySelector('input');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.innerHTML = show ? EYE_OFF : EYE;
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  };
});

// The message line under a form ("Wrong password" ...)
function formMessage(form, text, ok) {
  const line = form.querySelector('.form-msg');
  if (!line) return;
  line.className = 'message form-msg' + (ok ? ' success' : '');
  line.textContent = text;
  if (text && !ok) Fx.shake(line);
}
