// shop.js - the catalog, product cards, filters + pagination (done by the backend), live search
// suggestions, quick view, wishlist and the recently viewed strip.

let catalog = []; // ALL watches (for tiles, banners, cart, compare, order thumbnails)
let wish = JSON.parse(localStorage.getItem('wish') || '[]');
let recent = JSON.parse(localStorage.getItem('recent') || '[]');
let priceBounds = { min: 0, max: 0 };
let shopSeq = 0; // numbers each load so an old (slow) answer cannot overwrite a newer one

// what the filter bar currently asks for
const shop = { q: '', category: '', sort: '', minPrice: null, maxPrice: null, page: 1, limit: 4, wishOnly: false };

const HEART =
  '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.800-8 11-8 11z"/></svg>';

function findProduct(id) {
  return catalog.find((p) => p.id === id);
}

// ---------------------------------------------------------------- catalog
async function loadCatalog() {
  const data = await api('/api/products?limit=100');
  catalog = data.products;
  if (typeof renderArrivals === 'function') renderArrivals();
  if (currentProduct) {
    const fresh = findProduct(currentProduct.id);
    if (fresh) {
      currentProduct = fresh;
      showStock();
    }
  }
}

function renderArrivals() {
  fillGrid(
    'arrivalsGrid',
    catalog.filter((p) => p.badge)
  );
}

// categories for the select + price range for the slider
async function loadMeta() {
  const meta = await api('/api/products/meta');
  $('categorySelect').innerHTML = '<option value="">All categories</option>';
  for (const name of meta.categories) $('categorySelect').append(new Option(name, name));
  priceBounds = { min: Math.floor(meta.minPrice / 100) * 100, max: Math.ceil(meta.maxPrice / 100) * 100 };
  for (const id of ['minPrice', 'maxPrice']) {
    $(id).min = priceBounds.min;
    $(id).max = priceBounds.max;
  }
  resetPriceSlider();
}

// V2 "loadCategories": craft icons, collection tiles, banners and the hero watch
async function initCatalog() {
  document.querySelectorAll('.orb').forEach((orb) => (orb.innerHTML = craftIcon(orb.dataset.icon)));
  await Promise.all([loadCatalog(), loadMeta()]);
  wish = wish.filter((id) => findProduct(id));
  document.querySelectorAll('.tile').forEach((tile) => {
    const p = catalog.find((x) => x.category === tile.dataset.cat);
    if (p)
      tile.insertAdjacentHTML(
        'afterbegin',
        `<span class="tile-watch" style="position:absolute;right:6%;top:8%;height:84%">${watchSVG(p, getDefaultOptions(p))}</span>`
      );
    const svg = tile.querySelector('.watch');
    if (svg) svg.style.height = '100%';
  });
  $('heroWatch').innerHTML = heroWatchSVG();
  const pick = (name, fallback) => catalog.find((p) => p.name === name) || catalog[fallback] || catalog[0];
  if (catalog.length) {
    $('banA').innerHTML = watchSVG(pick('Field Classic', 2), getDefaultOptions(pick('Field Classic', 2)));
    $('banB').innerHTML = watchSVG(pick('Slim Graphite', 6), getDefaultOptions(pick('Slim Graphite', 6)));
  }
}

// ---------------------------------------------------------------- wishlist
function saveWish() {
  localStorage.setItem('wish', JSON.stringify(wish));
  $('wishCount').textContent = wish.length;
  $('wishCount').hidden = wish.length === 0;
}
function toggleWish(id, button) {
  const at = wish.indexOf(id);
  if (at >= 0) wish.splice(at, 1);
  else wish.push(id);
  button.classList.toggle('on', at < 0);
  if (at < 0) Fx.burst(button); // little particles fly out
  toast(at < 0 ? 'Saved to wishlist' : 'Removed from wishlist', at < 0 ? 'success' : '');
  saveWish();
  document.querySelectorAll('.heart[data-id="' + id + '"]').forEach((h) => h.classList.toggle('on', at < 0));
  if (shop.wishOnly && currentView === 'shop') loadShop();
}

// ---------------------------------------------------------------- cards
function makeCard(product, index) {
  const sale = product.compareAt > product.price;
  const tag = product.badge || (sale ? 'Sale' : '');
  const stock = stockInfo(product);
  const card = document.createElement('article');
  card.className = 'card rv';
  card.tabIndex = 0;
  card.style.setProperty('--i', index % 8);
  card.innerHTML = `<span class="tag${tag === 'Sale' ? ' sale' : ''}"${tag ? '' : ' hidden'}></span>
    <button class="heart" data-id="${product.id}" aria-label="Save to wishlist">${HEART}</button>
    <div class="sw">
      <div class="stage">${watchSVG(product, getDefaultOptions(product))}</div>
      <span class="stock-badge ${stock.cls}" ${stock.cls === 'ok' ? 'hidden' : ''}></span>
      <button class="qv-btn" type="button">Quick view</button>
      <button class="cmp" type="button" data-id="${product.id}" aria-label="Compare" title="Compare">⇄</button>
    </div>
    <h3></h3><p class="muted cat"></p><div class="rate"></div><div class="pr"><b></b><s></s></div>`;
  card.querySelector('.tag').textContent = tag;
  card.querySelector('.stock-badge').textContent = stock.text;
  card.querySelector('h3').textContent = product.name;
  card.querySelector('.cat').textContent = product.category;
  card.querySelector('.rate').innerHTML = ratingLine(product);
  card.querySelector('.pr b').textContent = 'From ' + formatMoney(product.price);
  card.querySelector('.pr s').textContent = sale ? formatMoney(product.compareAt) : '';
  const heart = card.querySelector('.heart');
  heart.classList.toggle('on', wish.includes(product.id));
  heart.onclick = (e) => {
    e.stopPropagation();
    toggleWish(product.id, heart);
  };
  card.querySelector('.qv-btn').onclick = (e) => {
    e.stopPropagation();
    openQuickView(product);
  };
  const cmp = card.querySelector('.cmp');
  cmp.classList.toggle('on', compareIds.includes(product.id));
  cmp.onclick = (e) => {
    e.stopPropagation();
    toggleCompare(product, card.querySelector('.stage'));
  };
  card.onclick = () => openProduct(product);
  card.onkeydown = (e) => {
    if (e.key === 'Enter' && e.target === card) openProduct(product);
  };
  return card;
}

function fillGrid(id, list) {
  $(id).innerHTML = '';
  list.forEach((product, index) => $(id).appendChild(makeCard(product, index)));
  watchReveals();
}

// ---------------------------------------------------------------- shop page (filters + pages)
function isPlainShop() {
  return !shop.q && !shop.category && !shop.sort && !shop.wishOnly && shop.minPrice === null && shop.maxPrice === null;
}

function shopQuery() {
  const params = new URLSearchParams();
  if (shop.q) params.set('q', shop.q);
  if (shop.category) params.set('category', shop.category);
  if (shop.sort) params.set('sort', shop.sort);
  if (shop.minPrice !== null) params.set('minPrice', shop.minPrice);
  if (shop.maxPrice !== null) params.set('maxPrice', shop.maxPrice);
  if (shop.wishOnly) params.set('ids', wish.join(','));
  params.set('page', shop.page);
  params.set('limit', shop.limit);
  return '/api/products?' + params.toString();
}

async function loadShop() {
  const seq = ++shopSeq;
  const grid = $('productGrid');
  const first = grid.children.length === 0;
  const plain = isPlainShop();

  $('hero').hidden = $('arrivalsBox').hidden = !plain;
  $('classicsTitle').textContent = shop.wishOnly ? 'Your Wishlist' : plain ? 'Explore Our Classics' : 'Results';
  $('shopError').hidden = true;
  $('noResults').hidden = true;
  grid.style.minHeight = grid.offsetHeight + 'px'; // keep the height while cards change: no layout jump

  // start asking the server right away, and let the old cards fade out at the same time
  const request =
    shop.wishOnly && wish.length === 0
      ? Promise.resolve({ products: [], total: 0, pages: 1, page: 1 })
      : api(shopQuery());
  request.catch(() => {}); // the real error is handled below
  if (first) Fx.skeletons(grid, shop.limit);
  else await Fx.leaveCards(grid);
  const timer = setTimeout(() => {
    if (seq === shopSeq && grid.children.length) Fx.skeletons(grid, shop.limit);
  }, 120);

  let data;
  try {
    data = await request;
  } catch (err) {
    clearTimeout(timer);
    if (seq !== shopSeq) return;
    grid.innerHTML = '';
    grid.style.minHeight = '';
    $('shopError').hidden = false;
    $('shopError').innerHTML = '';
    $('shopError').append(make('span', '', 'Could not load watches: ' + err.message + ' '));
    const retry = make('button', 'chip', 'Try again');
    retry.onclick = loadShop;
    $('shopError').append(retry);
    return;
  }
  clearTimeout(timer);
  if (seq !== shopSeq) return; // a newer request replaced this one

  if (data.page > data.pages) {
    shop.page = data.pages;
    return loadShop();
  }
  fillGrid('productGrid', data.products);
  grid.style.minHeight = '';
  $('noResults').textContent = shop.wishOnly
    ? 'Nothing saved yet. Tap the heart on a watch.'
    : 'No watches match your filters.';
  $('noResults').hidden = data.products.length > 0;
  const from = data.total ? (data.page - 1) * data.limit + 1 : 0;
  $('resultsInfo').textContent = data.total
    ? 'Showing ' + from + '-' + (from + data.products.length - 1) + ' of ' + data.total + ' watches'
    : '';
  renderPager(data.page, data.pages);
  renderRecent($('recentShop'));
  updateHeader();
}

// "Page 1 of 3" with Previous / numbers / Next
function renderPager(page, pages) {
  const box = $('pager');
  box.innerHTML = '';
  if (pages <= 1) return;
  const add = (label, target, extra) => {
    const b = make('button', 'pg' + (extra || ''), label);
    b.disabled = target < 1 || target > pages || target === page;
    if (target === page && !extra) b.classList.add('on');
    b.onclick = () => {
      shop.page = target;
      loadShop().then(() => $('classics').scrollIntoView({ behavior: Fx.reduced() ? 'auto' : 'smooth' }));
    };
    box.append(b);
  };
  add('‹ Prev', page - 1, ' nav');
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) add(String(n), n);
    else if (Math.abs(n - page) === 2) box.append(make('span', 'dots', '…'));
  }
  add('Next ›', page + 1, ' nav');
  box.append(make('span', 'muted small pinfo', 'Page ' + page + ' of ' + pages));
}

// ---- filter controls
function reloadFromStart() {
  shop.page = 1;
  loadShop();
}
$('categorySelect').onchange = () => {
  shop.category = $('categorySelect').value;
  shop.wishOnly = false;
  reloadFromStart();
};
$('sortSelect').onchange = () => {
  shop.sort = $('sortSelect').value;
  reloadFromStart();
};
$('resetFilters').onclick = () => resetShopFilters(true);

// the search box waits until you stop typing (debounce), then asks the server
let searchTimer = null;
$('searchInput').oninput = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    shop.q = $('searchInput').value.trim();
    shop.wishOnly = false;
    reloadFromStart();
    loadSuggestions(shop.q);
  }, 300);
};

// price slider: two range inputs
function resetPriceSlider() {
  $('minPrice').value = priceBounds.min;
  $('maxPrice').value = priceBounds.max;
  drawPriceSlider();
}
function drawPriceSlider() {
  const lo = Number($('minPrice').value),
    hi = Number($('maxPrice').value);
  const span = Math.max(1, priceBounds.max - priceBounds.min);
  $('priceLabel').textContent = formatMoney(lo) + ' – ' + formatMoney(hi);
  $('rangeFill').style.transform =
    'translateX(' + ((lo - priceBounds.min) / span) * 100 + '%) scaleX(' + (hi - lo) / span + ')';
}
let priceTimer = null;
function onPriceInput(which) {
  let lo = Number($('minPrice').value),
    hi = Number($('maxPrice').value);
  if (lo > hi) {
    if (which === 'min') $('minPrice').value = lo = hi;
    else $('maxPrice').value = hi = lo;
  }
  drawPriceSlider();
  clearTimeout(priceTimer);
  priceTimer = setTimeout(() => {
    shop.minPrice = lo > priceBounds.min ? lo : null;
    shop.maxPrice = hi < priceBounds.max ? hi : null;
    shop.wishOnly = false;
    reloadFromStart();
  }, 350);
}
$('minPrice').oninput = () => onPriceInput('min');
$('maxPrice').oninput = () => onPriceInput('max');

function resetShopFilters(reload) {
  shop.q = '';
  shop.category = '';
  shop.sort = '';
  shop.minPrice = null;
  shop.maxPrice = null;
  shop.page = 1;
  shop.wishOnly = false;
  $('searchInput').value = '';
  $('categorySelect').value = '';
  $('sortSelect').value = '';
  resetPriceSlider();
  closeSuggestions();
  if (reload) loadShop();
}

// ---------------------------------------------------------------- live search suggestions
let suggestIndex = -1;
let suggestSeq = 0;
async function loadSuggestions(text) {
  const seq = ++suggestSeq;
  if (text.length < 2) return closeSuggestions();
  try {
    const data = await api('/api/products?limit=5&q=' + encodeURIComponent(text)); // the backend search endpoint
    if (seq !== suggestSeq) return;
    const box = $('suggest');
    box.innerHTML = '';
    suggestIndex = -1;
    if (!data.products.length) box.innerHTML = '<li class="none">No watch found</li>';
    data.products.forEach((p, i) => {
      const li = make('li', 'sg');
      li.style.setProperty('--i', i);
      li.setAttribute('role', 'option');
      li.innerHTML = '<span class="thumb"></span><span><b></b><small class="muted"></small></span><em></em>';
      li.querySelector('.thumb').innerHTML = watchSVG(p, getDefaultOptions(p));
      li.querySelector('b').textContent = p.name;
      li.querySelector('small').textContent = p.category;
      li.querySelector('em').textContent = formatMoney(p.price);
      li.onmousedown = (e) => {
        e.preventDefault();
        closeSuggestions();
        openProduct(findProduct(p.id) || p);
      };
      box.append(li);
    });
    box.hidden = false;
    $('searchInput').setAttribute('aria-expanded', 'true');
  } catch (err) {
    closeSuggestions();
  }
}
function closeSuggestions() {
  suggestSeq++;
  $('suggest').hidden = true;
  $('searchInput').setAttribute('aria-expanded', 'false');
}
$('searchInput').onblur = () => setTimeout(closeSuggestions, 150);
$('searchInput').onkeydown = (e) => {
  const items = [...$('suggest').querySelectorAll('.sg')];
  if ($('suggest').hidden || !items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    suggestIndex = (suggestIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((li, i) => li.classList.toggle('active', i === suggestIndex));
  } else if (e.key === 'Enter' && suggestIndex >= 0) {
    e.preventDefault();
    items[suggestIndex].onmousedown(e);
  } else if (e.key === 'Escape') {
    e.stopPropagation();
    closeSuggestions();
  }
};

// ---------------------------------------------------------------- option picker (product page + quick view)
// Draws "Case: Steel" swatches and "Strap" chips. Clicking one updates "selected" and calls onPick.
function buildOptionPicker(box, product, selected, onPick) {
  box.innerHTML = '';
  for (const group in product.options) {
    const label = make('div', 'muted', group + ': ' + selected[group]);
    const row = make('div', 'options');
    for (const option of product.options[group]) {
      const button = make('button', group === 'Case' ? 'swatch' : 'chip');
      button.type = 'button';
      button.setAttribute('aria-label', option.name);
      if (group === 'Case') button.style.background = option.color;
      else button.textContent = option.name;
      button.classList.toggle('on', selected[group] === option.name);
      button.onclick = () => {
        if (selected[group] === option.name) return;
        selected[group] = option.name;
        row.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === button));
        label.textContent = group + ': ' + option.name;
        onPick(group, option);
      };
      row.append(button);
    }
    box.append(label, row);
  }
}

// The picture of a watch inside a stage: float (idle bobbing) > rot (drag rotation) > svg
function stageMarkup(product, selected, view, mode) {
  return (
    '<div class="float"><div class="rot' +
    (mode === 'swap' ? ' swap' : '') +
    '">' +
    watchSVG(product, selected, view) +
    '</div></div>'
  );
}

// Change one option on a stage that is already on screen:
//  - Case colour: only a CSS variable changes, so the colour fades smoothly (fill transition)
//  - Strap: the new strap picture fades in over the old one (cross-fade)
function applyOptionToStage(stage, product, selected, group, option, view) {
  const rot = stage.querySelector('.rot');
  if (!rot) return;
  if (group === 'Case') {
    rot.querySelectorAll('.watch').forEach((svg) => svg.style.setProperty('--case', option.color));
    return;
  }
  const old = rot.querySelector('.watch:not(.xout)');
  const holder = make('div');
  holder.innerHTML = watchSVG(product, selected, view);
  const fresh = holder.firstElementChild;
  if (Fx.reduced() || !old) {
    rot.innerHTML = '';
    rot.append(fresh);
    return;
  }
  fresh.classList.add('xin');
  old.classList.add('xout');
  rot.append(fresh);
  setTimeout(() => {
    old.remove();
    fresh.classList.remove('xin');
  }, 520);
}

// ---------------------------------------------------------------- quick view modal
let qvProduct = null,
  qvSelected = {};
function openQuickView(product) {
  qvProduct = product;
  qvSelected = getDefaultOptions(product);
  const stock = stockInfo(product);
  $('qvStage').innerHTML = stageMarkup(product, qvSelected, 0);
  $('qvCat').textContent = product.category;
  $('qvName').textContent = product.name;
  $('qvRating').innerHTML = ratingLine(product, true);
  $('qvStock').textContent = stock.text;
  $('qvStock').className = 'stock-badge ' + stock.cls;
  $('qvAdd').disabled = product.stock < 1;
  const price = getPrice(product, qvSelected);
  $('qvPrice').innerHTML = '<b></b>';
  $('qvPrice').firstChild.textContent = formatMoney(price);
  $('qvPrice').firstChild.dataset.val = price;
  buildOptionPicker($('qvOptions'), product, qvSelected, (group, option) => {
    applyOptionToStage($('qvStage'), product, qvSelected, group, option, 0);
    Fx.countTo($('qvPrice').firstChild, getPrice(product, qvSelected), { format: formatMoney, duration: 450 });
  });
  Fx.openModal($('quickModal'), '.modal-x');
}
$('qvAdd').onclick = () => {
  const svg = $('qvStage').querySelector('.watch');
  Fx.buttonFlow($('qvAdd'), async () => addToCart(qvProduct, qvSelected, 1, svg, true));
  setTimeout(() => {
    Fx.closeModal($('quickModal'));
    openDrawer();
  }, 900);
};
$('qvMore').onclick = () => {
  Fx.closeModal($('quickModal'));
  openProduct(qvProduct);
};

// ---------------------------------------------------------------- recently viewed
function pushRecent(id) {
  recent = [id, ...recent.filter((x) => x !== id)].slice(0, 7);
  localStorage.setItem('recent', JSON.stringify(recent));
}
function renderRecent(box, excludeId) {
  const items = recent
    .map(findProduct)
    .filter((p) => p && p.id !== excludeId)
    .slice(0, 6);
  box.hidden = items.length === 0;
  const row = box.querySelector('.recent-row');
  row.innerHTML = '';
  items.forEach((p, i) => {
    const b = make('button', 'recent-card');
    b.style.setProperty('--i', i);
    b.innerHTML = '<span class="thumb"></span><b></b><span class="muted small"></span>';
    b.querySelector('.thumb').innerHTML = watchSVG(p, getDefaultOptions(p));
    b.querySelector('b').textContent = p.name;
    b.querySelector('.muted').textContent = formatMoney(p.price);
    b.onclick = () => openProduct(p);
    row.append(b);
  });
  box.classList.remove('in');
  requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('in'))); // slides in
}
