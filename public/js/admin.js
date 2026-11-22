// admin.js - the admin dashboard (admin role only).
// The page is hidden for normal users here in the frontend, AND every admin API route is
// protected on the backend (protect + restrictTo('admin')), so hiding is never the only defence.

let adminTab = 'overview';
const STYLE_LIST = ['chrono', 'diver', 'field', 'moon', 'dress', 'pilot'];

function isAdmin() {
  return !!(currentUser && currentUser.role === 'admin');
}

// called by showView('admin')
function enterAdmin() {
  moveTabInk();
  showAdminTab(adminTab);
}

$('adminTabs')
  .querySelectorAll('button')
  .forEach((b) => (b.onclick = () => showAdminTab(b.dataset.tab)));

function moveTabInk() {
  const on = $('adminTabs').querySelector('button.on');
  if (!on) return;
  $('tabInk').style.width = on.offsetWidth + 'px';
  $('tabInk').style.transform = 'translateX(' + on.offsetLeft + 'px)';
}

async function showAdminTab(tab) {
  adminTab = tab;
  $('adminTabs')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  moveTabInk();
  const body = $('adminBody');
  body.innerHTML = '<div class="skeleton-block"></div>';
  try {
    if (tab === 'overview') await renderOverview(body);
    if (tab === 'watches') await renderWatches(body);
    if (tab === 'orders') await renderAdminOrders(body);
    if (tab === 'coupons') await renderCoupons(body);
    body.classList.remove('tab-in');
    void body.offsetWidth;
    body.classList.add('tab-in');
  } catch (err) {
    body.innerHTML = '';
    body.append(make('p', 'message', err.message));
  }
}

// ---------------------------------------------------------------- overview
async function renderOverview(body) {
  const s = await api('/api/admin/stats');
  const low = s.lowStock.length
    ? s.lowStock
        .map(
          (p) =>
            `<li class="${p.stock === 0 ? 'out' : ''}"><span>${esc(p.name)}</span><b>${p.stock === 0 ? 'Out of stock' : p.stock + ' left'}</b></li>`
        )
        .join('')
    : '<li class="muted">Nothing is running low.</li>';
  body.innerHTML = `
    <div class="stat-grid">
      <div class="stat"><small>Total revenue</small><b id="stRevenue">₹0</b></div>
      <div class="stat"><small>Total orders</small><b id="stOrders">0</b></div>
      <div class="stat"><small>Best-selling watch</small><b class="txt">${s.bestSelling ? esc(s.bestSelling.name) : '–'}</b><span class="muted small">${s.bestSelling ? s.bestSelling.units + ' sold' : 'No sales yet'}</span></div>
      <div class="stat"><small>Customers / Watches</small><b><span id="stCust">0</span> / <span id="stProd">0</span></b></div>
    </div>
    <div class="chart-grid">
      <div class="panel"><h3>Revenue, last 7 days</h3><div id="lineChart"></div></div>
      <div class="panel"><h3>Top selling watches</h3><div id="barChart"></div></div>
    </div>
    <div class="chart-grid">
      <div class="panel"><h3>Low stock (3 or fewer)</h3><ul class="low-list">${low}</ul></div>
      <div class="panel"><h3>Orders by status</h3><div class="status-row">${Object.entries(s.statusCounts)
        .map(([k, v]) => `<div><b>${v}</b><span class="status s-${k.toLowerCase()}">${k}</span></div>`)
        .join('')}</div></div>
    </div>`;
  Fx.countTo($('stRevenue'), s.totalRevenue, { format: formatMoney, duration: 1200 });
  Fx.countTo($('stOrders'), s.totalOrders, { duration: 1000 });
  Fx.countTo($('stCust'), s.totalCustomers, { duration: 900 });
  Fx.countTo($('stProd'), s.totalProducts, { duration: 900 });
  drawLineChart($('lineChart'), s.revenueByDay);
  drawBarChart($('barChart'), s.topProducts);
}

// A line chart drawn as SVG. The line "draws itself" with a CSS stroke animation.
function drawLineChart(box, days) {
  const W = 560,
    H = 220,
    pad = 34;
  const max = Math.max(1000, ...days.map((d) => d.revenue));
  const x = (i) => pad + (i * (W - pad * 2)) / (days.length - 1);
  const y = (v) => H - pad - (v / max) * (H - pad * 2);
  const points = days.map((d, i) => [x(i), y(d.revenue)]);
  const line = points.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  const area = line + `L${x(days.length - 1)} ${H - pad}L${x(0)} ${H - pad}Z`;
  let grid = '';
  for (let k = 0; k <= 3; k++) {
    const gy = H - pad - (k / 3) * (H - pad * 2);
    grid += `<line x1="${pad}" x2="${W - pad}" y1="${gy}" y2="${gy}" class="grid-line"/><text x="${pad - 6}" y="${gy + 4}" text-anchor="end" class="axis">${Math.round((max * k) / 3 / 1000)}k</text>`;
  }
  const labels = days
    .map(
      (d, i) =>
        `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" class="axis">${d.date.slice(8)}/${d.date.slice(5, 7)}</text>`
    )
    .join('');
  const dots = points
    .map(
      (p, i) =>
        `<circle cx="${p[0]}" cy="${p[1]}" r="4" class="dot" style="--i:${i}"><title>${days[i].date}: ${formatMoney(days[i].revenue)}</title></circle>`
    )
    .join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="chart line-chart">${grid}<path d="${area}" class="area"/><path d="${line}" class="stroke" pathLength="1"/>${dots}${labels}</svg>`;
}

// A bar chart: the bars grow from the bottom (CSS scaleY animation)
function drawBarChart(box, items) {
  if (!items.length) {
    box.innerHTML = '<p class="muted">No sales yet.</p>';
    return;
  }
  const W = 560,
    H = 220,
    pad = 34;
  const max = Math.max(...items.map((i) => i.units));
  const slot = (W - pad * 2) / items.length;
  let svg = '';
  items.forEach((item, i) => {
    const h = (item.units / max) * (H - pad * 2 - 14);
    const bx = pad + i * slot + slot * 0.2;
    svg += `<rect x="${bx}" y="${H - pad - h}" width="${slot * 0.6}" height="${h}" rx="3" class="bar-rect" style="--i:${i}"/>
      <text x="${bx + slot * 0.3}" y="${H - pad - h - 6}" text-anchor="middle" class="axis strong">${item.units}</text>
      <text x="${bx + slot * 0.3}" y="${H - 12}" text-anchor="middle" class="axis">${esc(item.name.length > 11 ? item.name.slice(0, 10) + '…' : item.name)}</text>`;
  });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="chart"><line x1="${pad}" x2="${W - pad}" y1="${H - pad}" y2="${H - pad}" class="grid-line"/>${svg}</svg>`;
}

// ---------------------------------------------------------------- watches (CRUD)
async function renderWatches(body) {
  const data = await api('/api/products?limit=100&sort=newest');
  body.innerHTML =
    '<div class="bar-top"><span class="muted">' +
    data.total +
    ' watches</span><button class="btn-primary slim" id="addWatch">+ Add watch</button></div><div class="table-wrap"><table class="atable"><thead><tr><th></th><th>Name</th><th>Category</th><th>Style</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody></tbody></table></div>';
  const tbody = body.querySelector('tbody');
  data.products.forEach((p) => {
    const tr = make('tr');
    tr.innerHTML = `<td class="thumbcell"></td><td><b></b></td><td></td><td></td><td></td>
      <td><div class="stock-edit"><input type="number" min="0" max="100000" aria-label="Stock" /><button class="chip">Save</button></div></td>
      <td class="actions"><button class="chip edit">Edit</button> <button class="chip del">Delete</button></td>`;
    tr.querySelector('.thumbcell').innerHTML = watchSVG(p, getDefaultOptions(p));
    tr.querySelector('b').textContent = p.name;
    const cells = tr.querySelectorAll('td');
    cells[2].textContent = p.category;
    cells[3].textContent = p.style;
    cells[4].textContent = formatMoney(p.price);
    const input = tr.querySelector('input');
    input.value = p.stock;
    // update stock only
    tr.querySelector('.stock-edit .chip').onclick = async () => {
      try {
        await api('/api/products/' + p.id + '/stock', { method: 'PATCH', body: { stock: Number(input.value) } });
        toast('Stock updated for ' + p.name, 'success');
        loadCatalog();
      } catch (err) {
        toast(err.message, 'error');
        Fx.shake(input);
      }
    };
    tr.querySelector('.edit').onclick = () => openWatchForm(p);
    const del = tr.querySelector('.del');
    del.onclick = async () => {
      if (!del.classList.contains('sure')) {
        // first click asks "Sure?", second click deletes
        del.classList.add('sure');
        del.textContent = 'Sure?';
        setTimeout(() => {
          del.classList.remove('sure');
          del.textContent = 'Delete';
        }, 3000);
        return;
      }
      try {
        await api('/api/products/' + p.id, { method: 'DELETE' });
        toast(p.name + ' deleted');
        tr.classList.add('row-out');
        setTimeout(() => {
          tr.remove();
          loadCatalog();
        }, 350);
      } catch (err) {
        toast(err.message, 'error');
      }
    };
    tbody.append(tr);
  });
  $('addWatch').onclick = () => openWatchForm(null);
}

// The add / edit form (modal) with a LIVE preview drawn by the same watchSVG() the shop uses
function openWatchForm(product) {
  const modal = $('adminModal');
  const p = product || {
    name: '',
    category: 'Dress',
    price: '',
    compareAt: '',
    stock: 5,
    description: '',
    style: 'dress',
    dial: '#1c2541',
    badge: '',
    options: {
      Case: [{ name: 'Steel', color: '#c4c8cc', extra: 0 }],
      Strap: [{ name: 'Leather', color: '#7a4a2b', extra: 0 }],
    },
  };
  modal.innerHTML = `<div class="modal-card admin-card">
    <button class="modal-x" data-close aria-label="Close">&times;</button>
    <div class="admin-form-grid">
      <form id="watchForm" novalidate>
        <h2>${product ? 'Edit watch' : 'Add a watch'}</h2>
        <div class="two">
          <div class="field"><input id="wName" placeholder=" " maxlength="80" /><label for="wName">Name</label><i class="tick"></i><small class="err"></small></div>
          <div class="field"><input id="wCategory" list="catList" placeholder=" " maxlength="30" /><label for="wCategory">Category</label><i class="tick"></i><small class="err"></small><datalist id="catList"><option value="Dress"><option value="Sport"><option value="Field"></datalist></div>
        </div>
        <div class="two three">
          <div class="field"><input id="wPrice" type="number" min="1" placeholder=" " /><label for="wPrice">Price (₹)</label><i class="tick"></i><small class="err"></small></div>
          <div class="field"><input id="wCompare" type="number" min="0" placeholder=" " /><label for="wCompare">Compare-at (₹)</label><i class="tick"></i><small class="err"></small></div>
          <div class="field"><input id="wStock" type="number" min="0" placeholder=" " /><label for="wStock">Stock</label><i class="tick"></i><small class="err"></small></div>
        </div>
        <div class="field"><textarea id="wDesc" rows="2" placeholder=" " maxlength="600"></textarea><label for="wDesc">Description</label></div>
        <div class="two three">
          <label class="sel">Style<select id="wStyle">${STYLE_LIST.map((s) => '<option>' + s + '</option>').join('')}</select></label>
          <label class="sel">Dial color<input id="wDial" type="color" /></label>
          <div class="field"><input id="wBadge" placeholder=" " maxlength="12" /><label for="wBadge">Badge (e.g. New)</label></div>
        </div>
        <div class="opt-group"><b>Case options</b><div id="caseRows"></div><button type="button" class="chip" data-add="Case">+ Add case</button></div>
        <div class="opt-group"><b>Strap options</b><div id="strapRows"></div><button type="button" class="chip" data-add="Strap">+ Add strap</button><p class="muted small">Strap names Leather, Metal or Rubber get their own texture.</p></div>
        <p class="message" id="watchError" role="alert"></p>
        <button class="btn-primary btn-fx" type="submit"><span class="lbl">${product ? 'Save changes' : 'Add watch'}</span><i class="spin-ic"></i><svg class="ck" viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></button>
      </form>
      <div class="preview"><small class="muted">Live preview</small><div class="stage" id="wPreview"></div></div>
    </div></div>`;
  $('wName').value = p.name;
  $('wCategory').value = p.category;
  $('wPrice').value = p.price;
  $('wCompare').value = p.compareAt || '';
  $('wStock').value = p.stock;
  $('wDesc').value = p.description || '';
  $('wStyle').value = p.style;
  $('wDial').value = p.dial;
  $('wBadge').value = p.badge || '';

  const groups = {
    Case: JSON.parse(JSON.stringify(p.options.Case)),
    Strap: JSON.parse(JSON.stringify(p.options.Strap)),
  };
  const rowsBox = { Case: $('caseRows'), Strap: $('strapRows') };

  function preview() {
    const fake = {
      id: 'preview',
      name: $('wName').value,
      category: $('wCategory').value,
      price: 1,
      style: $('wStyle').value,
      dial: $('wDial').value,
      options: groups,
    };
    $('wPreview').innerHTML = watchSVG(fake, getDefaultOptions(fake));
  }
  function drawRows(group) {
    rowsBox[group].innerHTML = '';
    groups[group].forEach((opt, i) => {
      const row = make('div', 'opt-row');
      row.innerHTML =
        '<input class="n" placeholder="Name" maxlength="20" /><input class="c" type="color" aria-label="Color" /><input class="e" type="number" placeholder="+₹" aria-label="Extra price" /><button type="button" class="x" aria-label="Remove">&times;</button>';
      row.querySelector('.n').value = opt.name;
      row.querySelector('.c').value = opt.color;
      row.querySelector('.e').value = opt.extra;
      row.querySelector('.n').oninput = (e) => {
        opt.name = e.target.value;
        preview();
      };
      row.querySelector('.c').oninput = (e) => {
        opt.color = e.target.value;
        preview();
      };
      row.querySelector('.e').oninput = (e) => {
        opt.extra = Number(e.target.value);
      };
      row.querySelector('.x').onclick = () => {
        if (groups[group].length > 1) {
          groups[group].splice(i, 1);
          drawRows(group);
          preview();
        } else toast('Keep at least one option', 'error');
      };
      rowsBox[group].append(row);
    });
  }
  drawRows('Case');
  drawRows('Strap');
  preview();
  modal.querySelectorAll('[data-add]').forEach(
    (b) =>
      (b.onclick = () => {
        const g = b.dataset.add;
        if (groups[g].length >= 6) return toast('Up to 6 options', 'error');
        groups[g].push({ name: g === 'Case' ? 'Black' : 'Rubber', color: '#1c1c1c', extra: 0 });
        drawRows(g);
        preview();
      })
  );
  ['wName', 'wCategory', 'wStyle', 'wDial'].forEach((id) => ($(id).oninput = preview));

  const required = (label) => (v) => (String(v).trim() ? '' : label + ' is required');
  const positive = (label) => (v) => (Number(v) > 0 ? '' : label + ' must be above 0');
  const zeroPlus = (label) => (v) =>
    v !== '' && Number(v) >= 0 && Number.isInteger(Number(v)) ? '' : label + ' must be a whole number (0 or more)';
  $('watchForm').onsubmit = async (e) => {
    e.preventDefault();
    $('watchError').textContent = '';
    if (
      !validateAll([
        [$('wName'), Rules.name],
        [$('wCategory'), required('Category')],
        [$('wPrice'), positive('Price')],
        [$('wStock'), zeroPlus('Stock')],
      ])
    )
      return;
    if (groups.Case.some((o) => !o.name.trim()) || groups.Strap.some((o) => !o.name.trim())) {
      $('watchError').textContent = 'Every option needs a name';
      return Fx.shake($('watchError'));
    }
    const body = {
      name: $('wName').value,
      category: $('wCategory').value,
      price: Number($('wPrice').value),
      compareAt: Number($('wCompare').value) || 0,
      stock: Number($('wStock').value),
      description: $('wDesc').value,
      style: $('wStyle').value,
      dial: $('wDial').value,
      badge: $('wBadge').value,
      options: groups,
    };
    try {
      await Fx.buttonFlow(modal.querySelector('button[type=submit]'), () =>
        api(product ? '/api/products/' + product.id : '/api/products', { method: product ? 'PUT' : 'POST', body: body })
      );
      toast(product ? 'Watch updated' : 'Watch added', 'success');
      Fx.closeModal(modal);
      await loadCatalog();
      showAdminTab('watches');
    } catch (err) {
      $('watchError').textContent = err.message;
      Fx.shake($('watchError'));
    }
  };
  Fx.openModal(modal, '#wName');
}

// ---------------------------------------------------------------- orders
async function renderAdminOrders(body) {
  body.innerHTML =
    '<div class="bar-top"><label class="sel inline">Status <select id="orderFilter"><option value="">All</option>' +
    STATUS_STEPS.map((s) => '<option>' + s + '</option>').join('') +
    '</select></label></div><div class="table-wrap"><table class="atable"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody></tbody></table></div><p class="muted" id="noOrders" hidden>No orders found.</p>';
  const load = async () => {
    const status = $('orderFilter').value;
    const orders = await api('/api/orders' + (status ? '?status=' + status : ''));
    const tbody = body.querySelector('tbody');
    tbody.innerHTML = '';
    $('noOrders').hidden = orders.length > 0;
    orders.forEach((o) => {
      const tr = make('tr');
      tr.innerHTML =
        '<td><b></b></td><td></td><td></td><td class="small"></td><td></td><td><select class="status-select"></select></td><td><a class="chip linkbtn" target="_blank" rel="noopener">Invoice</a></td>';
      const td = tr.querySelectorAll('td');
      td[0].querySelector('b').textContent = o.orderNumber;
      td[1].textContent = (o.user && o.user.name) || o.customer.name;
      td[1].title = (o.user && o.user.email) || '';
      td[2].textContent = formatDate(o.createdAt);
      td[3].textContent = o.items.map((i) => i.qty + '× ' + i.name).join(', ');
      td[4].textContent = formatMoney(o.total);
      const select = tr.querySelector('select');
      STATUS_STEPS.forEach((s) => select.append(new Option(s, s)));
      select.value = o.status;
      select.className = 'status-select s-' + o.status.toLowerCase();
      select.onchange = async () => {
        try {
          const updated = await api('/api/orders/' + o.id + '/status', {
            method: 'PATCH',
            body: { status: select.value },
          });
          select.className = 'status-select s-' + updated.status.toLowerCase();
          toast(o.orderNumber + ' is now ' + updated.status, 'success');
        } catch (err) {
          toast(err.message, 'error');
          select.value = o.status;
        }
      };
      tr.querySelector('.linkbtn').href = '/invoice.html?id=' + o.id;
      tbody.append(tr);
    });
  };
  $('orderFilter').onchange = () => load().catch((err) => toast(err.message, 'error'));
  await load();
}

// ---------------------------------------------------------------- coupons
async function renderCoupons(body) {
  const coupons = await api('/api/coupons');
  body.innerHTML = `<div class="table-wrap"><table class="atable"><thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Used</th><th>Expires</th><th></th></tr></thead><tbody></tbody></table></div>
    <form class="coupon-form" id="couponForm" novalidate>
      <input id="cCode" placeholder="CODE" maxlength="20" aria-label="Code" />
      <select id="cType" aria-label="Type"><option value="percent">% off</option><option value="flat">₹ off</option></select>
      <input id="cValue" type="number" min="1" placeholder="Value" aria-label="Value" />
      <input id="cMin" type="number" min="0" placeholder="Min order" aria-label="Minimum order" />
      <input id="cLimit" type="number" min="0" placeholder="Usage limit (0 = no limit)" aria-label="Usage limit" />
      <input id="cExpiry" type="date" aria-label="Expiry date" />
      <button class="btn-primary slim" type="submit">Add coupon</button>
    </form><p class="message" id="couponError" role="alert"></p>`;
  const tbody = body.querySelector('tbody');
  coupons.forEach((c) => {
    const tr = make('tr');
    tr.innerHTML =
      '<td><b></b></td><td></td><td></td><td></td><td></td><td><button class="chip del">Delete</button></td>';
    const td = tr.querySelectorAll('td');
    td[0].querySelector('b').textContent = c.code;
    td[1].textContent = c.type === 'percent' ? c.value + '%' : formatMoney(c.value);
    td[2].textContent = c.minOrder ? formatMoney(c.minOrder) : '–';
    td[3].textContent = c.usedCount + (c.usageLimit ? ' / ' + c.usageLimit : '');
    td[4].textContent = c.expiresAt ? formatDate(c.expiresAt) : 'Never';
    tr.querySelector('.del').onclick = async () => {
      try {
        await api('/api/coupons/' + c.id, { method: 'DELETE' });
        toast('Coupon deleted');
        showAdminTab('coupons');
      } catch (err) {
        toast(err.message, 'error');
      }
    };
    tbody.append(tr);
  });
  $('couponForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/coupons', {
        method: 'POST',
        body: {
          code: $('cCode').value,
          type: $('cType').value,
          value: Number($('cValue').value),
          minOrder: Number($('cMin').value) || 0,
          usageLimit: Number($('cLimit').value) || 0,
          expiresAt: $('cExpiry').value || undefined,
        },
      });
      toast('Coupon added', 'success');
      showAdminTab('coupons');
    } catch (err) {
      $('couponError').textContent = err.message;
      Fx.shake($('couponError'));
    }
  };
}
