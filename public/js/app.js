// app.js - page switching (views), the product page, the hero scroll story, keyboard shortcuts and start-up.
// (Shop grid is in shop.js, cart in cart.js, the new effects are in animations.js.)

let currentView = 'shop';
let currentProduct = null; // the watch being viewed
let selected = {}; // chosen options, e.g. { Case: 'Steel', Strap: 'Leather' }
let qty = 1; // quantity chosen on the product page
let slide = 0; // which picture of the watch is showing (0 full, 1 dial, 2 crown)
let viewSeq = 0;

// Fade-up animation when something scrolls into view
const reveal = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        reveal.unobserve(e.target);
      }
    });
  },
  { threshold: 0.1 }
);
function watchReveals() {
  document.querySelectorAll('.rv:not(.in)').forEach((el) => reveal.observe(el));
}

// ---------------------------------------------------------------- views
const PAGE_VIEWS = ['shop', 'product', 'cart', 'orders', 'admin', 'compare'];

// Switch page: the old page fades + slides out, the new one fades + slides in.
// opts.push === false is used by the browser Back button (so we do not add history again).
async function showView(view, opts) {
  opts = opts || {};
  // protected pages: ask for a login first. (The backend protects the data too.)
  if (view === 'orders' && !requireLogin(() => showView('orders'))) return;
  if (view === 'admin') {
    if (!requireLogin(() => showView('admin'))) return;
    if (!isAdmin()) return toast('The admin dashboard is only for admins', 'error');
  }

  const seq = ++viewSeq;
  const leaving = $(currentView);
  if (currentView !== view && !leaving.hidden && !Fx.reduced()) {
    leaving.classList.add('view-out');
    await sleep(170);
    leaving.classList.remove('view-out');
    if (seq !== viewSeq) return; // another click happened meanwhile
  }

  if (opts.push !== false) {
    const id = view === 'product' && currentProduct ? currentProduct.id : '';
    const hash = '#' + view + (id ? '/' + id : '');
    if (location.hash !== hash) history.pushState({ view: view, id: id }, '', hash);
  }

  for (const name of PAGE_VIEWS) $(name).hidden = name !== view;
  currentView = view;
  if (view === 'shop') loadShop();
  if (view === 'cart') enterCart();
  if (view === 'orders') loadOrders();
  if (view === 'admin') enterAdmin();
  if (view === 'compare') renderCompare();

  window.scrollTo(0, 0);
  saveCart();
  watchReveals();
  updateHeader();
  renderTray();
  $(view).classList.add('view-in');
  setTimeout(() => $(view).classList.remove('view-in'), 700);
}

// the browser Back / Forward buttons
window.addEventListener('popstate', (e) => {
  const state = e.state || { view: 'shop' };
  if (state.view === 'product' && findProduct(state.id)) openProduct(findProduct(state.id), { push: false });
  else showView(state.view === 'product' ? 'shop' : state.view, { push: false });
});

// Header is see-through on top of the hero, solid white everywhere else
function updateHeader() {
  const onHero = !$('shop').hidden && !$('hero').hidden && $('hero').getBoundingClientRect().bottom > 90;
  document.body.classList.toggle('solid', !onHero);
  updateStory();
}

// ---------------------------------------------------------------- Scroll story: the hero watch opens up while you scroll
// (V2 code, unchanged.)
// [layer, start, end, moveY, scale, rotate, fades away?] - start/end are scroll progress (0 to 1)
const STEPS = [
  ['L-hands', 0.1, 0.3, -90, 1.1, 0, true],
  ['L-bezel', 0.28, 0.5, -70, 1.3, 0, true],
  ['L-brace', 0.25, 0.5, 0, 0.9, 0, true],
  ['L-dial', 0.48, 0.68, -60, 1.12, 0, true],
  ['L-rotor', 0.64, 0.84, 0, 1, -75, true],
  ['L-mov', 0.84, 1, 0, 1.45, 0, false],
];
let gearEls = [];
function updateStory() {
  const hero = $('hero');
  if (hero.hidden || $('shop').hidden) return;
  const box = hero.getBoundingClientRect();
  const p = clamp(-box.top / (box.height - window.innerHeight), 0, 1);
  for (const [cls, from, to, y, scale, rot, fade] of STEPS) {
    const layer = hero.querySelector('.' + cls);
    if (!layer) continue;
    const t = clamp((p - from) / (to - from), 0, 1);
    layer.style.transform = `translateY(${y * t}px) scale(${1 + (scale - 1) * t}) rotate(${rot * t}deg)`;
    layer.style.opacity = fade ? 1 - clamp((t - 0.3) / 0.7, 0, 1) : 1;
  }
  if (!gearEls.length) {
    gearEls = [...hero.querySelectorAll('.gear')];
    gearEls.forEach((g) => (g.style.transformOrigin = g.dataset.cx + 'px ' + g.dataset.cy + 'px'));
  }
  gearEls.forEach((g) => (g.style.transform = `rotate(${p * g.dataset.sp * 900}deg)`));
  hero.querySelectorAll('.cap').forEach((c) => c.classList.toggle('on', p >= c.dataset.a && p < c.dataset.b));
  $('storyIntro').classList.toggle('off', p > 0.06);
  $('scrollHint').classList.toggle('off', p > 0.02);
  $('storyBar').style.width = p * 100 + '%';
}

// ---------------------------------------------------------------- product page
function showStock() {
  const stock = stockInfo(currentProduct);
  $('productStock').textContent = stock.text;
  $('productStock').className = 'stock-badge ' + stock.cls;
  $('addToCartButton').disabled = $('buyNowButton').disabled = currentProduct.stock < 1;
}

async function openProduct(product, opts) {
  currentProduct = findProduct(product.id) || product;
  product = currentProduct;
  selected = getDefaultOptions(product);
  qty = 1;
  slide = 0;
  pushRecent(product.id);
  $('productCategory').textContent = product.category;
  $('productName').textContent = product.name;
  $('crumbName').textContent = product.name;
  $('productDescription').textContent = product.description;
  $('productRating').innerHTML = ratingLine(product, true);
  $('qtyVal').textContent = 1;
  showStock();

  buildOptionPicker($('productOptions'), product, selected, onProductOption);
  drawStage();
  drawThumbs();
  drawPrice(false);

  const similar = catalog.filter((p) => p.id !== product.id);
  similar.sort((a, b) => (b.category === product.category) - (a.category === product.category));
  fillGrid('similarGrid', similar.slice(0, 4));
  renderRecent($('recentProduct'), product.id);
  syncCompareButtons();
  loadReviews(product);
  await showView('product', opts);
}

// the watch picture: float (idle) > rot (drag) > svg
function drawStage(mode) {
  $('productStage').innerHTML = stageMarkup(currentProduct, selected, slide, mode);
}
function drawThumbs() {
  $('thumbs').innerHTML = '';
  [0, 1, 2].forEach((view) => {
    const button = make('button', view === slide ? 'on' : '');
    button.setAttribute('aria-label', 'View ' + (view + 1));
    button.innerHTML = watchSVG(currentProduct, selected, view);
    button.onclick = () => setSlide(view);
    $('thumbs').appendChild(button);
  });
}
function setSlide(view) {
  slide = (view + 3) % 3;
  drawStage('swap');
  $('thumbs')
    .querySelectorAll('button')
    .forEach((b, i) => b.classList.toggle('on', i === slide));
}

// price shown with the compare-at price; "animate" counts the numbers up or down
function drawPrice(animate) {
  const price = getPrice(currentProduct, selected);
  const was = currentProduct.compareAt + price - currentProduct.price;
  const hasWas = currentProduct.compareAt > currentProduct.price;
  if (!$('productPrice').querySelector('.pnum'))
    $('productPrice').innerHTML = '<b class="pnum"></b><s class="pwas"></s>';
  const now = $('productPrice').querySelector('.pnum'),
    old = $('productPrice').querySelector('.pwas');
  if (animate) {
    Fx.countTo(now, price, { format: formatMoney, duration: 500 });
    if (hasWas) Fx.countTo(old, was, { format: formatMoney, duration: 500 });
  } else {
    now.dataset.val = price;
    now.textContent = formatMoney(price);
    old.dataset.val = was;
    old.textContent = hasWas ? formatMoney(was) : '';
  }
}

function onProductOption(group, option) {
  applyOptionToStage($('productStage'), currentProduct, selected, group, option, slide);
  drawThumbs();
  drawPrice(true);
}

$('addToCartButton').onclick = () => {
  const svg = $('productStage').querySelector('.watch');
  Fx.buttonFlow($('addToCartButton'), async () => addToCart(currentProduct, selected, qty, svg));
};
$('buyNowButton').onclick = () => {
  addToCart(currentProduct, selected, qty, null, true);
  showView('cart');
};
$('qtyMinus').onclick = () => {
  qty = Math.max(1, qty - 1);
  $('qtyVal').textContent = qty;
  popNumber($('qtyVal'));
};
$('qtyPlus').onclick = () => {
  qty = Math.min(Math.min(10, currentProduct.stock), qty + 1);
  $('qtyVal').textContent = qty;
  popNumber($('qtyVal'));
};

// ---------------------------------------------------------------- navigation
function goHome() {
  resetShopFilters(false);
  return showView('shop');
}
async function goTo(target, focus) {
  resetShopFilters(false);
  await showView('shop');
  await loadShop();
  $(target).scrollIntoView({ behavior: Fx.reduced() ? 'auto' : 'smooth' });
  if (focus) $('searchInput').focus({ preventScroll: true });
}
async function goToCollection(category) {
  resetShopFilters(false);
  shop.category = category;
  $('categorySelect').value = category;
  await showView('shop');
  await loadShop();
  $('classics').scrollIntoView({ behavior: Fx.reduced() ? 'auto' : 'smooth' });
}

$('logo').onclick = goHome;
$('backButton').onclick = goHome;
$('navShop').onclick = () => goTo('classics');
$('navNew').onclick = () => goTo('arrivalsBox');
$('navSearch').onclick = () => goTo('classics', true);
$('promoClose').onclick = () => {
  $('promo').hidden = true;
};
$('navCart').onclick = () => showView('cart');
$('navWish').onclick = () => {
  resetShopFilters(false);
  shop.wishOnly = true;
  showView('shop');
};
$('navTheme').onclick = () => Fx.toggleTheme($('navTheme'));
$('shopNow').onclick = (e) => {
  e.preventDefault();
  $('classics').scrollIntoView({ behavior: 'smooth' });
};
document.querySelectorAll('[data-cat]').forEach((el) => (el.onclick = () => goToCollection(el.dataset.cat)));
$('newsForm').onsubmit = (e) => {
  e.preventDefault();
  const ok = /^\S+@\S+\.\S+$/.test($('newsEmail').value.trim());
  $('newsMsg').className = ok ? 'message success' : 'message';
  $('newsMsg').textContent = ok ? 'Thanks for subscribing!' : 'Please enter a valid email address.';
  if (!ok) Fx.shake($('newsForm'));
  if (ok) $('newsEmail').value = '';
};

// ---------------------------------------------------------------- keyboard shortcuts
//  /  focus the search box     Esc  close modals and drawers (animations.js)     ← →  change the watch view
document.addEventListener('keydown', (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !Fx.layers.length) {
    e.preventDefault();
    goTo('classics', true);
  }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && currentView === 'product' && !typing && !Fx.layers.length) {
    setSlide(slide + (e.key === 'ArrowRight' ? 1 : -1));
  }
});

// ---------------------------------------------------------------- scroll effects
// header shrinks + blurs, progress bar, banner parallax, back-to-top button
let frame = 0,
  lastY = 0;
window.addEventListener(
  'scroll',
  () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const y = window.scrollY,
        max = document.documentElement.scrollHeight - innerHeight;
      $('top').classList.toggle('scrolled', y > 10);
      $('progress').style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
      updateHeader();
      // header slides away while reading down, comes back when scrolling up
      $('top').classList.toggle('hide', y > lastY && y > 300 && document.body.classList.contains('solid'));
      lastY = y;
      // banner watches drift at a different speed than the page (parallax)
      document.querySelectorAll('.banner').forEach((b) => {
        const r = b.getBoundingClientRect();
        b.querySelector('span:last-child').style.setProperty('--py', (r.top / innerHeight - 0.5) * -60 + 'px');
      });
      Fx.updateBackToTop();
    });
  },
  { passive: true }
);

// custom cursor: a clock hand. Its tip is the real pointer and it turns to face the way you move (V2 code)
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const hand = $('cursor');
  hand.innerHTML =
    '<svg viewBox="0 0 40 90" width="22" height="50"><path d="M20 2L26 22L22 64H18L14 22Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round" /><path d="M20 10L22.500 24L21 58H19L17.500 24Z" fill="#cfd5e3" /><rect x="18" y="68" width="4" height="18" fill="#fff" stroke="#111" stroke-width="1.400" /><circle class="hub" cx="20" cy="66" r="6.500" fill="#fff" stroke="#111" stroke-width="1.600" /><circle cx="20" cy="66" r="2.400" fill="#e4572e" /></svg>';
  let x = 0,
    y = 0,
    px = 0,
    py = 0,
    angle = -35,
    target = -35,
    scale = 1,
    goal = 1,
    moved = 0;
  document.addEventListener('mousemove', (e) => {
    x = e.clientX;
    y = e.clientY;
    hand.classList.add('on');
    const over = !!e.target.closest('a,button,.card,.tile,input,select,summary,textarea,.recent-card,.sg');
    hand.classList.toggle('big', over);
    goal = over ? 1.3 : 1;
    const dx = x - px,
      dy = y - py;
    if (dx * dx + dy * dy > 16) {
      target = (Math.atan2(dx, -dy) * 180) / Math.PI;
      px = x;
      py = y;
      moved = performance.now();
    }
  });
  document.addEventListener('mousedown', () => (goal = 0.8));
  document.addEventListener('mouseup', () => (goal = hand.classList.contains('big') ? 1.3 : 1));
  document.addEventListener('mouseleave', () => hand.classList.remove('on'));
  (function turn() {
    if (performance.now() - moved > 700) target = -35; // rests like a normal pointer
    const diff = ((target - angle + 540) % 360) - 180; // shortest way round
    angle += diff * 0.14;
    scale += (goal - scale) * 0.2;
    hand.style.transform = `translate(${x - 11}px,${y - 1}px) rotate(${angle}deg) scale(${scale})`;
    requestAnimationFrame(turn);
  })();
}
// footer wordmark: letters rise one by one
const mark = document.querySelector('.mark');
mark.innerHTML = [...mark.textContent]
  .map((ch, i) => `<span style="transition-delay:${i * 70}ms">${ch}</span>`)
  .join('');
mark.classList.add('rv');
document.querySelectorAll('.title').forEach((t) => t.classList.add('rv'));

// ---------------------------------------------------------------- start
async function start() {
  $('loaderIcon').innerHTML = craftIcon('gear');
  Fx.initBackToTop();
  Fx.startClock();
  Fx.heroParallax();
  Fx.rotatable($('productStage'));
  history.replaceState({ view: 'shop' }, '', '#shop');
  try {
    await Promise.all([loadSession(), initCatalog()]);
    syncCart();
    saveWish();
    syncCompareButtons();
    renderTray();
    showView('shop', { push: false });
  } catch (err) {
    $('shopError').hidden = false;
    $('shopError').textContent = 'Could not reach the server: ' + err.message;
  }
  setTimeout(() => $('loader').classList.add('done'), 1100); // intro screen fades away
}
start();
