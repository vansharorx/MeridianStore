// auth.js - signup, login, logout, the navbar user menu and "please log in" guards.
// The JWT token is kept in localStorage; api() in utils.js sends it with every request.

let currentUser = null;
let afterLogin = null; // what to do after a successful login (e.g. continue checkout)

function setSession(token, user) {
  localStorage.setItem('meridian_token', token);
  currentUser = user;
  updateNavUser();
}

function clearSession() {
  localStorage.removeItem('meridian_token');
  currentUser = null;
  updateNavUser();
}

// api() calls this when the server says 401 for a logged-in user
function handleExpiredSession() {
  if (!currentUser) return;
  clearSession();
  toast('Your session expired. Please log in again.', 'error');
  if (['orders', 'admin'].includes(currentView)) showView('shop');
}

// On page load: if a token is saved, ask the server who we are
async function loadSession() {
  if (!localStorage.getItem('meridian_token')) return;
  try {
    const data = await api('/api/auth/me');
    currentUser = data.user;
  } catch (err) {
    localStorage.removeItem('meridian_token');
  }
  updateNavUser();
}

// Navbar: shows the user's first name, admin link only for admins
function updateNavUser() {
  const name = currentUser ? currentUser.name.split(' ')[0] : 'Login';
  $('navUserName').textContent = currentUser ? 'Hi, ' + name : 'Login';
  $('menuAdmin').hidden = !(currentUser && currentUser.role === 'admin');
  $('navUser').classList.toggle('in', !!currentUser);
  if (!currentUser) closeUserMenu();
  // checkout is pre-filled with the saved name and address
  if (typeof prefillCheckout === 'function') prefillCheckout();
}

// ---------- user dropdown ----------
function closeUserMenu() {
  $('userMenu').classList.remove('open');
  $('navUser').setAttribute('aria-expanded', 'false');
  setTimeout(() => {
    if (!$('userMenu').classList.contains('open')) $('userMenu').hidden = true;
  }, 220);
}
function toggleUserMenu() {
  const menu = $('userMenu');
  if (!menu.hidden && menu.classList.contains('open')) return closeUserMenu();
  menu.hidden = false;
  requestAnimationFrame(() => menu.classList.add('open'));
  $('navUser').setAttribute('aria-expanded', 'true');
}
$('navUser').onclick = (e) => {
  e.stopPropagation();
  if (!currentUser) openAuth('login');
  else toggleUserMenu();
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('.user-wrap')) closeUserMenu();
});
$('menuOrders').onclick = () => {
  closeUserMenu();
  showView('orders');
};
$('menuAdmin').onclick = () => {
  closeUserMenu();
  showView('admin');
};
$('menuLogout').onclick = logout;

async function logout() {
  closeUserMenu();
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch (err) {
    /* the token is deleted anyway */
  }
  clearSession();
  toast('You are logged out');
  if (['orders', 'admin'].includes(currentView)) showView('shop');
}

// Ask for a login before something that needs it. Returns true if already logged in.
function requireLogin(callback) {
  if (currentUser) return true;
  openAuth('login', callback);
  return false;
}

// ---------- the login / signup modal ----------
function openAuth(mode, callback) {
  afterLogin = callback || null;
  flipAuth(mode, true);
  Fx.openModal($('authModal'), mode === 'signup' ? '#signupName' : '#loginEmail');
}

// Flip between the two forms (3D flip, CSS in animations.css)
function flipAuth(mode, instant) {
  const flip = $('authFlip');
  if (instant) flip.classList.add('no-anim');
  flip.classList.toggle('signup', mode === 'signup');
  $('loginForm').inert = mode === 'signup'; // the hidden face cannot be tabbed into
  $('signupForm').inert = mode !== 'signup';
  if (instant) {
    void flip.offsetWidth;
    flip.classList.remove('no-anim');
  } else setTimeout(() => $(mode === 'signup' ? 'signupName' : 'loginEmail').focus({ preventScroll: true }), 380);
}
document.querySelectorAll('[data-flip]').forEach((b) => (b.onclick = () => flipAuth(b.dataset.flip)));

// client side validation
liveValidate($('loginEmail'), Rules.email);
liveValidate($('loginPassword'), Rules.loginPassword);
liveValidate($('signupName'), Rules.name);
liveValidate($('signupEmail'), Rules.email);
liveValidate($('signupPassword'), Rules.password);

// Both forms use this: send the data, save the session, close the modal
async function submitAuth(form, url, body) {
  const button = form.querySelector('button[type="submit"]');
  formMessage(form, '');
  try {
    const data = await (async () => {
      let result;
      await Fx.buttonFlow(button, async () => {
        result = await api(url, { method: 'POST', body: body });
      });
      return result;
    })();
    setSession(data.token, data.user);
    toast('Welcome, ' + data.user.name.split(' ')[0], 'success');
    form.reset();
    resetFields(form);
    Fx.closeModal($('authModal'));
    if (afterLogin) {
      const next = afterLogin;
      afterLogin = null;
      setTimeout(next, 350);
    }
  } catch (err) {
    formMessage(form, err.message); // for example "Invalid email or password"
  }
}

$('loginForm').onsubmit = (e) => {
  e.preventDefault();
  if (
    !validateAll([
      [$('loginEmail'), Rules.email],
      [$('loginPassword'), Rules.loginPassword],
    ])
  )
    return;
  submitAuth($('loginForm'), '/api/auth/login', { email: $('loginEmail').value, password: $('loginPassword').value });
};

$('signupForm').onsubmit = (e) => {
  e.preventDefault();
  if (
    !validateAll([
      [$('signupName'), Rules.name],
      [$('signupEmail'), Rules.email],
      [$('signupPassword'), Rules.password],
    ])
  )
    return;
  submitAuth($('signupForm'), '/api/auth/signup', {
    name: $('signupName').value,
    email: $('signupEmail').value,
    password: $('signupPassword').value,
  });
};
