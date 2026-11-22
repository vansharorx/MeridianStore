// cart.js - the shopping cart: kept in the browser (localStorage), shown in the mini drawer and on
// the cart page, priced by the SERVER (/api/orders/quote), and sent to the server at checkout.
// Each cart item: { productId, name, options: { Case, Strap }, unit, qty }
// "unit" is only for display. The server calculates the real prices again.

let cart = JSON.parse(localStorage.getItem('cart') || '[]');
let couponCode = localStorage.getItem('cartCoupon') || ''; // applied coupon code
let lastQuote = null; // the last answer from /api/orders/quote
let checkoutStep = 1; // 1 Details, 2 Review, 3 Confirmed
let quoteTimer = null;
const MAX_LINE_QTY = 10;

function saveCart() {
  localStorage.setItem('cart', JSON.stringify(cart));
  let count = 0;
  for (const item of cart) count += item.qty;
  $('cartCount').textContent = count;
  $('cartCount').hidden = count === 0;
}

function cartLines() {
  return cart.map((i) => ({ productId: i.productId, options: i.options, qty: i.qty }));
}

// Remove cart lines whose watch is gone and refresh the display prices (needs the catalog from shop.js)
function syncCart() {
  cart = cart.filter((item) => findProduct(item.productId));
  for (const item of cart) item.unit = getPrice(findProduct(item.productId), item.options);
  saveCart();
}

// ---------- add to cart ----------
// srcSvg = the watch picture that should fly to the cart icon (optional)
function addToCart(product, options, qty, srcSvg, noDrawer) {
  qty = qty || 1;
  const key = JSON.stringify(options);
  const found = cart.find((i) => i.productId === product.id && JSON.stringify(i.options) === key);
  if (found) {
    found.qty = Math.min(MAX_LINE_QTY, found.qty + qty);
  } else {
    cart.push({
      productId: product.id,
      name: product.name,
      options: { ...options },
      unit: getPrice(product, options),
      qty: qty,
    });
  }
  saveCart();
  const counter = $('cartCount');
  counter.classList.remove('bump');
  void counter.offsetWidth; // restart the animation
  counter.classList.add('bump');
  flyToCart(srcSvg);
  toast(product.name + ' added to your cart', 'success');
  if (!noDrawer) setTimeout(openDrawer, Fx.reduced() ? 0 : 450); // the drawer slides in while the watch is flying
}

// The watch picture flies from the product page into the cart icon
function flyToCart(srcSvg) {
  const src = srcSvg || (!$('product').hidden && $('productStage').querySelector('.watch'));
  if (!src || Fx.reduced()) return;
  const from = src.getBoundingClientRect(),
    to = $('navCart').getBoundingClientRect();
  const clone = src.cloneNode(true);
  Object.assign(clone.style, {
    position: 'fixed',
    left: from.left + 'px',
    top: from.top + 'px',
    width: from.width + 'px',
    height: from.height + 'px',
    zIndex: 95,
    pointerEvents: 'none',
    margin: 0,
    filter: 'none',
  });
  document.body.appendChild(clone);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  clone.animate(
    [
      { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
      {
        transform: `translate(${dx * 0.45}px,${dy * 0.45 - 90}px) scale(.45) rotate(160deg)`,
        opacity: 0.95,
        offset: 0.5,
      },
      { transform: `translate(${dx}px,${dy}px) scale(.04) rotate(360deg)`, opacity: 0.2 },
    ],
    { duration: 950, easing: 'cubic-bezier(.5,0,.7,.4)' }
  ).onfinish = () => clone.remove();
}

// ---------- change quantity / remove (used by the drawer and the cart page) ----------
function removeItem(item) {
  cart.splice(cart.indexOf(item), 1);
  saveCart();
  renderDrawer();
  if (!$('cart').hidden) {
    renderCart();
  }
}
function changeQty(item, delta) {
  const next = item.qty + delta;
  if (next < 1) return removeItem(item);
  if (next > MAX_LINE_QTY) return toast('You can order up to ' + MAX_LINE_QTY + ' of one watch', 'error');
  item.qty = next;
  saveCart();
}

// ---------- mini cart drawer ----------
let drawerTimer = null;
function renderDrawer() {
  const box = $('drawerItems');
  box.innerHTML = '';
  let total = 0;
  if (!cart.length) box.innerHTML = '<p class="muted center pad">Your cart is empty.</p>';
  cart.forEach((item, i) => {
    const product = findProduct(item.productId);
    const row = make('div', 'dr-row');
    row.style.setProperty('--i', i);
    row.innerHTML = `<div class="stage">${product ? watchSVG(product, item.options) : ''}</div>
      <div><b class="nm"></b><div class="muted small op"></div><div class="qty"><button aria-label="Less">-</button> <span class="q"></span> <button aria-label="More">+</button></div></div>
      <div class="dr-side"><b class="pr"></b><button class="x" aria-label="Remove">&times;</button></div>`;
    row.querySelector('.nm').textContent = item.name;
    row.querySelector('.op').textContent = Object.values(item.options).join(' / ');
    row.querySelector('.q').textContent = item.qty;
    row.querySelector('.pr').textContent = formatMoney(item.unit * item.qty);
    const [minus, plus] = row.querySelectorAll('.qty button');
    minus.onclick = () => {
      changeQty(item, -1);
      renderDrawer();
      popNumber(row.querySelector('.q'));
    };
    plus.onclick = () => {
      changeQty(item, 1);
      renderDrawer();
    };
    row.querySelector('.x').onclick = () => removeItem(item);
    box.appendChild(row);
    total += item.unit * item.qty;
  });
  Fx.countTo($('drawerTotal'), total, { format: formatMoney, duration: 500 });
  $('drawerCheckout').disabled = cart.length === 0;
}

function popNumber(el) {
  if (!Fx.reduced() && el)
    el.animate(
      [
        { transform: 'translateY(-8px) scale(1.4)', opacity: 0.2 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 280, easing: 'cubic-bezier(.2,.8,.3,1)' }
    );
}

function openDrawer() {
  renderDrawer();
  const drawer = $('drawer');
  if (drawer.classList.contains('open')) return restartDrawerTimer();
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  $('scrim').classList.add('show');
  Fx.layers.push(closeDrawer);
  restartDrawerTimer();
}
function closeDrawer() {
  clearTimeout(drawerTimer);
  $('drawer').classList.remove('open');
  $('drawer').setAttribute('aria-hidden', 'true');
  $('scrim').classList.remove('show');
  Fx.layers = Fx.layers.filter((fn) => fn !== closeDrawer);
}
// it closes by itself after a few seconds, unless the mouse is over it
function restartDrawerTimer() {
  clearTimeout(drawerTimer);
  drawerTimer = setTimeout(closeDrawer, 7000);
}
$('drawer').onmouseenter = () => clearTimeout(drawerTimer);
$('drawer').onmouseleave = restartDrawerTimer;
$('drawerClose').onclick = closeDrawer;
$('scrim').onclick = closeDrawer;
$('drawerCheckout').onclick = () => {
  closeDrawer();
  showView('cart');
};

// ---------- cart page ----------
function makeCartRow(item) {
  const product = findProduct(item.productId);
  const row = make('div', 'cart-row');
  row.dataset.pid = item.productId;
  row.innerHTML = `<div class="stage">${product ? watchSVG(product, item.options) : ''}</div>
    <div><b class="nm"></b><div class="muted op"></div><div class="row-warn small"></div></div>
    <div class="qty"><button aria-label="Less">-</button> <span class="q"></span> <button aria-label="More">+</button></div>
    <b class="line"></b><button class="chip">Remove</button>`;
  row.querySelector('.nm').textContent = item.name;
  row.querySelector('.op').textContent = Object.values(item.options).join(' / ');
  row.querySelector('.q').textContent = item.qty;
  row.querySelector('.line').textContent = formatMoney(item.unit * item.qty);
  row.querySelector('.line').dataset.val = item.unit * item.qty;

  // quantity buttons update this row in place (number pops, line total counts) then ask the server for new totals
  const [minus, plus] = row.querySelectorAll('.qty button');
  const update = (delta) => {
    const before = item.qty;
    changeQty(item, delta);
    if (!cart.includes(item) || item.qty === before) return;
    row.querySelector('.q').textContent = item.qty;
    popNumber(row.querySelector('.q'));
    Fx.countTo(row.querySelector('.line'), item.unit * item.qty, { format: formatMoney, duration: 450 });
    scheduleQuote();
  };
  minus.onclick = () => update(-1);
  plus.onclick = () => update(1);

  row.querySelector('.chip').onclick = () => {
    const done = () => {
      removeItem(item);
      toast('Item removed');
    };
    if (Fx.reduced()) return done();
    row.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateX(60px)' },
      ],
      { duration: 300 }
    ).onfinish = done;
  };
  return row;
}

// Fill the name/address fields from the logged-in user (only when they are still empty)
function prefillCheckout() {
  if (!currentUser) return;
  if (!$('customerName').value) $('customerName').value = currentUser.name;
  if (!$('customerAddress').value) $('customerAddress').value = currentUser.address || '';
}

function renderCart() {
  $('message').textContent = '';
  const box = $('cartItems');
  box.innerHTML = '';
  const empty = cart.length === 0;
  for (const id of ['shipBar', 'couponBox', 'checkoutForm']) $(id).hidden = empty;
  $('couponMsg').hidden = empty;
  $('summary').hidden = empty;
  if (empty) {
    box.innerHTML =
      '<p class="muted">Your cart is empty. Pick a watch to start.</p><button class="btn-outline" id="browseButton" style="max-width:260px">Browse watches</button>';
    $('browseButton').onclick = () => goTo('classics');
    return;
  }
  cart.forEach((item, i) => {
    const row = makeCartRow(item);
    row.style.animationDelay = i * 70 + 'ms';
    box.appendChild(row);
  });
  prefillCheckout();
  showCouponState();
  scheduleQuote(0);
}

// ---------- server prices (quote) ----------
function scheduleQuote(delay) {
  clearTimeout(quoteTimer);
  quoteTimer = setTimeout(refreshQuote, delay === undefined ? 250 : delay);
}

async function refreshQuote() {
  if (!cart.length) {
    lastQuote = null;
    return;
  }
  $('summary').classList.add('loading');
  try {
    lastQuote = await api('/api/orders/quote', {
      method: 'POST',
      body: { items: cartLines(), couponCode: couponCode || undefined },
    });
    showCouponState();
    renderSummary();
  } catch (err) {
    if (couponCode) {
      // most likely the coupon stopped being valid: drop it and try again without it
      couponCode = '';
      localStorage.removeItem('cartCoupon');
      setCouponMessage(err.message, false);
      Fx.shake($('couponBox'));
      showCouponState();
      return refreshQuote();
    }
    $('message').className = 'message';
    $('message').textContent = err.message;
  }
  $('summary').classList.remove('loading');
}

function renderSummary() {
  const q = lastQuote;
  if (!q) return;
  Fx.countTo($('sumSub'), q.subtotal, { format: formatMoney });
  $('sumDiscRow').hidden = q.discount === 0;
  $('sumDiscLabel').textContent = 'Discount (' + q.couponCode + ')';
  Fx.countTo($('sumDisc'), q.discount, { format: (n) => '−' + formatMoney(n) });
  Fx.countTo($('sumShip'), q.shipping, { format: (n) => (n < 0.5 ? 'Free' : formatMoney(n)) });
  Fx.countTo($('sumTotal'), q.total, { format: formatMoney });

  // free delivery progress bar
  const paid = q.subtotal - q.discount;
  const left = q.freeDeliveryAbove - paid;
  const wasFree = $('shipBar').classList.contains('free');
  $('shipBar').classList.toggle('free', left <= 0);
  $('shipText').textContent =
    left <= 0 ? 'You have unlocked free delivery!' : 'Add ' + formatMoney(left) + ' more for free delivery';
  $('shipFill').style.transform = 'scaleX(' + clamp(paid / q.freeDeliveryAbove, 0, 1).toFixed(3) + ')';
  if (left <= 0 && !wasFree && !Fx.reduced()) Fx.confettiFrom($('shipBar'), 18);

  // stock problems (sold out or not enough left) are shown on the cart lines and block checkout
  document.querySelectorAll('.cart-row').forEach((row) => {
    const issue = q.issues.find((i) => i.productId === row.dataset.pid);
    row.classList.toggle('bad', !!issue);
    row.querySelector('.row-warn').textContent = issue ? issue.message + ' - lower the quantity or remove it' : '';
  });
  $('toReview').disabled = q.issues.length > 0;
  $('toReview').title = q.issues.length ? q.issues[0].message : '';
}

// ---------- coupon ----------
function setCouponMessage(text, ok) {
  $('couponMsg').className = 'message' + (ok ? ' success' : '');
  $('couponMsg').textContent = text;
}

function showCouponState() {
  const applied = couponCode !== '';
  $('couponInput').disabled = applied;
  if (applied) $('couponInput').value = couponCode;
  $('couponApply').textContent = applied ? 'Remove' : 'Apply';
  $('couponBox').classList.toggle('applied', applied);
}

$('couponApply').onclick = async () => {
  if (couponCode) {
    // "Remove"
    couponCode = '';
    localStorage.removeItem('cartCoupon');
    $('couponInput').value = '';
    setCouponMessage('Coupon removed', true);
    showCouponState();
    return refreshQuote();
  }
  const code = $('couponInput').value.trim().toUpperCase();
  if (!code) {
    setCouponMessage('Type a coupon code first', false);
    Fx.shake($('couponBox'));
    return;
  }
  $('couponApply').disabled = true;
  try {
    // ask the server: is it active, not expired, under its usage limit? what is the new total?
    const q = await api('/api/orders/quote', { method: 'POST', body: { items: cartLines(), couponCode: code } });
    couponCode = q.couponCode;
    localStorage.setItem('cartCoupon', couponCode);
    lastQuote = q;
    setCouponMessage(couponCode + ' applied: you save ' + formatMoney(q.discount), true);
    showCouponState();
    renderSummary();
    Fx.confettiFrom($('couponApply'));
    toast('Coupon ' + couponCode + ' applied', 'success');
  } catch (err) {
    setCouponMessage(err.message, false);
    Fx.shake($('couponBox'));
  }
  $('couponApply').disabled = false;
};
$('couponInput').onkeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('couponApply').click();
  }
};

// ---------- checkout steps: Details -> Review -> Confirmed ----------
function setStep(n, instant) {
  const from = ['stepDetails', 'stepReview', 'stepDone'][checkoutStep - 1];
  const to = ['stepDetails', 'stepReview', 'stepDone'][n - 1];
  checkoutStep = n;
  document.querySelectorAll('#steps li').forEach((li) => {
    const step = Number(li.dataset.step);
    li.classList.toggle('on', step === n);
    li.classList.toggle('done', step < n);
  });
  $('stepsFill').style.transform = 'scaleX(' + (n - 1) / 2 + ')';
  if (from !== to) {
    const leaving = $(from);
    const enter = () => {
      leaving.hidden = true;
      $(to).hidden = false;
      if (!instant && !Fx.reduced())
        $(to).animate(
          [
            { opacity: 0, transform: 'translateX(40px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' }
        );
    };
    if (instant || Fx.reduced()) enter();
    else
      leaving.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(-40px)' }], { duration: 200 }).onfinish =
        enter;
  }
  window.scrollTo({ top: 0, behavior: instant ? 'auto' : 'smooth' });
}

// called by showView('cart')
function enterCart() {
  if (checkoutStep !== 1) setStep(1, true);
  renderCart();
}

$('checkoutForm').onsubmit = async (e) => {
  e.preventDefault();
  $('message').textContent = '';
  const ok = validateAll([
    [$('customerName'), Rules.name],
    [$('customerPhone'), Rules.phone],
    [$('customerAddress'), Rules.address],
  ]);
  if (!ok) return;
  if (!requireLogin(goToReview)) {
    toast('Please log in to continue to checkout');
    return;
  }
  goToReview();
};
liveValidate($('customerName'), Rules.name);
liveValidate($('customerPhone'), Rules.phone);
liveValidate($('customerAddress'), Rules.address);

async function goToReview() {
  $('toReview').disabled = true;
  await refreshQuote(); // fresh prices and stock from the server
  $('toReview').disabled = !!(lastQuote && lastQuote.issues.length);
  if (!lastQuote) return;
  if (lastQuote.issues.length) {
    $('message').className = 'message';
    $('message').textContent = lastQuote.issues[0].message;
    Fx.shake($('message'));
    return;
  }
  renderReview();
  setStep(2);
}

function renderReview() {
  const q = lastQuote;
  const box = $('stepReview');
  box.innerHTML = `<div class="review-box">
      <h3>Review your order</h3>
      <div class="rv-block"><small class="muted">Deliver to</small><p class="who"></p><p class="muted addr"></p></div>
      <div class="rv-items"></div>
      <div class="summary static"></div>
      <p class="message" id="reviewMsg" role="alert"></p>
      <div class="rv-actions"><button class="chip" id="reviewBack" type="button">Back</button>
        <button class="btn-primary btn-fx" id="placeButton"><span class="lbl">Place order</span><i class="spin-ic"></i><svg class="ck" viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></button></div>
    </div>`;
  box.querySelector('.who').textContent =
    $('customerName').value + ($('customerPhone').value ? ' · ' + $('customerPhone').value : '');
  box.querySelector('.addr').textContent = $('customerAddress').value;
  const items = box.querySelector('.rv-items');
  q.lines.forEach((line) => {
    const row = make('div', 'rv-row');
    row.innerHTML = '<span></span><b></b>';
    row.firstChild.textContent = line.qty + ' × ' + line.name + ' (' + Object.values(line.options).join(' / ') + ')';
    row.lastChild.textContent = formatMoney(line.price * line.qty);
    items.append(row);
  });
  let sum = `<div class="srow"><span>Subtotal</span><b>${formatMoney(q.subtotal)}</b></div>`;
  if (q.discount)
    sum += `<div class="srow"><span>Discount (${q.couponCode})</span><b>−${formatMoney(q.discount)}</b></div>`;
  sum += `<div class="srow"><span>Delivery</span><b>${q.shipping ? formatMoney(q.shipping) : 'Free'}</b></div><div class="srow total"><span>Total</span><b>${formatMoney(q.total)}</b></div>`;
  box.querySelector('.summary').innerHTML = sum;
  $('reviewBack').onclick = () => setStep(1);
  $('placeButton').onclick = () => placeOrder($('placeButton'));
}

async function placeOrder(button) {
  const body = {
    customer: {
      name: $('customerName').value,
      address: $('customerAddress').value,
      phone: $('customerPhone').value || undefined,
    },
    items: cartLines(),
    couponCode: couponCode || undefined,
    saveAddress: $('saveAddress').checked,
  };
  let order = null;
  try {
    await Fx.buttonFlow(button, async () => {
      order = await api('/api/orders', { method: 'POST', body: body });
    });
  } catch (err) {
    $('reviewMsg').textContent = err.message; // for example "Only 1 left of Abyss 300"
    Fx.shake($('reviewMsg'));
    if (err.status === 409 || err.status === 404) {
      await loadCatalog();
      syncCart();
      setTimeout(() => {
        setStep(1);
        renderCart();
      }, 1200);
    }
    return;
  }
  if (body.saveAddress && currentUser) currentUser.address = body.customer.address;
  cart = [];
  couponCode = '';
  localStorage.removeItem('cartCoupon');
  saveCart();
  renderDrawer();
  renderDone(order);
  setStep(3);
  setTimeout(() => Fx.confettiFrom($('stepDone').querySelector('.done-check'), 70), 500);
  loadCatalog(); // stock changed
}

function renderDone(order) {
  const box = $('stepDone');
  box.innerHTML = `<div class="done-box">
      <svg class="done-check" viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M14 27l8 8 16-17"/></svg>
      <h3>Thank you! Your order is placed</h3>
      <p class="muted">Order number <b class="ono"></b></p>
      <p class="done-total"></p>
      <div class="rv-actions center">
        <a class="btn-primary linkbtn" id="doneInvoice" target="_blank" rel="noopener">View invoice</a>
        <button class="btn-outline" id="doneOrders">My Orders</button>
        <button class="chip" id="doneShop">Continue shopping</button>
      </div></div>`;
  box.querySelector('.ono').textContent = order.orderNumber;
  box.querySelector('.done-total').textContent = 'Total paid: ' + formatMoney(order.total);
  $('doneInvoice').href = '/invoice.html?id=' + order.id;
  $('doneOrders').onclick = () => showView('orders');
  $('doneShop').onclick = () => goTo('classics');
}
