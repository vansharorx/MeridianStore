// compare.js - pick 2-3 watches, see them in a floating tray, then in a side-by-side table.

let compareIds = JSON.parse(localStorage.getItem('compare') || '[]');
const MAX_COMPARE = 3;

function saveCompare() {
  localStorage.setItem('compare', JSON.stringify(compareIds));
}

// Add or remove a watch. "fromEl" is the card/stage whose watch should fly into the tray.
function toggleCompare(product, fromEl) {
  const at = compareIds.indexOf(product.id);
  if (at >= 0) {
    compareIds.splice(at, 1);
  } else {
    if (compareIds.length >= MAX_COMPARE) return toast('You can compare up to ' + MAX_COMPARE + ' watches', 'error');
    compareIds.push(product.id);
    if (fromEl) Fx.fly(fromEl, $('compareTray'));
  }
  saveCompare();
  renderTray(at < 0 ? product.id : null);
  syncCompareButtons();
}

// every "compare" button on the page shows whether its watch is selected
function syncCompareButtons() {
  document.querySelectorAll('.cmp').forEach((b) => b.classList.toggle('on', compareIds.includes(b.dataset.id)));
  if (typeof currentProduct !== 'undefined' && currentProduct) {
    const on = compareIds.includes(currentProduct.id);
    $('compareButton').classList.toggle('on', on);
    $('compareButton').textContent = on ? '✓ Added to compare' : '+ Add to compare';
  }
}

function renderTray(newId) {
  const tray = $('compareTray');
  compareIds = compareIds.filter((id) => findProduct(id));
  const box = $('trayItems');
  box.innerHTML = '';
  compareIds.forEach((id) => {
    const product = findProduct(id);
    const item = make('div', 'tray-item' + (id === newId ? ' pop-in' : ''));
    item.innerHTML = '<span class="thumb"></span><button aria-label="Remove from compare">&times;</button>';
    item.querySelector('.thumb').innerHTML = watchSVG(product, getDefaultOptions(product));
    item.title = product.name;
    item.querySelector('button').onclick = () => toggleCompare(product);
    box.append(item);
  });
  $('trayHint').textContent = compareIds.length < 2 ? 'Pick at least 2 watches' : compareIds.length + ' selected';
  $('trayGo').disabled = compareIds.length < 2;
  tray.classList.toggle('show', compareIds.length > 0 && currentView !== 'compare');
}

$('trayGo').onclick = () => showView('compare');
$('trayClear').onclick = () => {
  compareIds = [];
  saveCompare();
  renderTray();
  syncCompareButtons();
};
$('compareBack').onclick = () => goHome();
$('compareButton').onclick = () => toggleCompare(currentProduct, $('productStage'));

// ---------- the comparison table ----------
function renderCompare() {
  const box = $('compareBody');
  const items = compareIds.map(findProduct).filter(Boolean);
  if (items.length < 2) {
    box.innerHTML =
      '<p class="muted">Pick at least 2 watches with the Compare button, then come back here.</p><button class="btn-outline" id="cmpBrowse" style="max-width:260px">Browse watches</button>';
    $('cmpBrowse').onclick = () => goTo('classics');
    return;
  }
  const lowest = Math.min(...items.map((p) => p.price));
  const bestRating = Math.max(...items.map((p) => p.ratingAvg));

  // each row: [label, function that returns the cell html, is this the best value?]
  const rows = [
    ['Price from', (p) => '<b>' + formatMoney(p.price) + '</b>', (p) => p.price === lowest],
    ['Category', (p) => esc(p.category)],
    ['Style', (p) => esc(p.style)],
    [
      'Case options',
      (p) =>
        p.options.Case.map(
          (o) => `<span class="swatch mini" title="${esc(o.name)}" style="background:${o.color}"></span>`
        ).join('') +
        '<div class="muted small">' +
        p.options.Case.map((o) => esc(o.name)).join(', ') +
        '</div>',
    ],
    [
      'Strap options',
      (p) => p.options.Strap.map((o) => '<span class="chip mini">' + esc(o.name) + '</span>').join(' '),
    ],
    ['Rating', (p) => ratingLine(p, true), (p) => p.ratingCount > 0 && p.ratingAvg === bestRating],
    ['Stock', (p) => '<span class="stock-badge ' + stockInfo(p).cls + '">' + stockInfo(p).text + '</span>'],
    [
      '',
      (p) =>
        '<button class="btn-outline cmp-add" data-id="' +
        p.id +
        '"' +
        (p.stock < 1 ? ' disabled' : '') +
        '>Add to cart</button><button class="chip wide cmp-open" data-id="' +
        p.id +
        '">View details</button>',
    ],
  ];

  let html = '<div class="cmp-scroll"><table class="cmp-table"><thead><tr><th></th>';
  items.forEach(
    (p) =>
      (html += `<th><div class="stage cmp-stage">${watchSVG(p, getDefaultOptions(p))}</div><h3>${esc(p.name)}</h3><button class="link-del cmp-remove" data-id="${p.id}">Remove</button></th>`)
  );
  html += '</tr></thead><tbody>';
  rows.forEach(([label, cell, best], i) => {
    html += `<tr class="cmp-row" style="--i:${i}"><th scope="row">${label}</th>`;
    items.forEach((p) => (html += '<td class="' + (best && best(p) ? 'best' : '') + '">' + cell(p) + '</td>'));
    html += '</tr>';
  });
  box.innerHTML = html + '</tbody></table></div>';

  box.querySelectorAll('.cmp-add').forEach(
    (b) =>
      (b.onclick = () => {
        const p = findProduct(b.dataset.id);
        addToCart(p, getDefaultOptions(p), 1, b.closest('table').querySelector('.cmp-stage .watch'));
      })
  );
  box.querySelectorAll('.cmp-open').forEach((b) => (b.onclick = () => openProduct(findProduct(b.dataset.id))));
  box.querySelectorAll('.cmp-remove').forEach(
    (b) =>
      (b.onclick = () => {
        toggleCompare(findProduct(b.dataset.id));
        renderCompare();
      })
  );
}

// escape text before putting it into innerHTML (names can come from the admin form)
function esc(text) {
  return String(text).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}
