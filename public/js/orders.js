// orders.js - "My Orders": order history with an animated Placed -> Packed -> Shipped -> Delivered tracker.

const STATUS_STEPS = ['Placed', 'Packed', 'Shipped', 'Delivered'];

async function loadOrders() {
  const box = $('ordersList');
  box.innerHTML = '<div class="skeleton-block"></div><div class="skeleton-block"></div>';
  try {
    const orders = await api('/api/orders'); // the server only returns THIS user's orders
    box.innerHTML = '';
    if (!orders.length) {
      box.innerHTML =
        '<p class="muted">You have not placed any orders yet.</p><button class="btn-outline" id="ordersBrowse" style="max-width:260px">Browse watches</button>';
      $('ordersBrowse').onclick = () => goTo('classics');
      return;
    }
    orders.forEach((order, i) => box.append(makeOrderCard(order, i)));
    watchReveals();
  } catch (err) {
    box.innerHTML = '';
    const line = make('p', 'message', 'Could not load your orders: ' + err.message);
    const retry = make('button', 'chip', 'Try again');
    retry.onclick = loadOrders;
    box.append(line, retry);
  }
}

function makeOrderCard(order, index) {
  const card = make('article', 'order rv');
  card.style.setProperty('--i', Math.min(index, 4));
  const current = STATUS_STEPS.indexOf(order.status);

  // date when each status was reached
  const when = {};
  (order.statusHistory || []).forEach((h) => (when[h.status] = h.at));

  let steps = '';
  STATUS_STEPS.forEach((name, k) => {
    const state = k < current ? 'done' : k === current ? 'done current' : '';
    steps += `<div class="tstep ${state}" style="--k:${k}"><b>${k <= current ? '✓' : k + 1}</b><span>${name}</span><small>${when[name] ? formatDate(when[name]) : ''}</small></div>`;
  });

  card.innerHTML = `<div class="o-head">
      <div><b class="ono"></b><div class="muted small odate"></div></div>
      <span class="status s-${order.status.toLowerCase()}"></span>
    </div>
    <div class="track" style="--p:${(current / (STATUS_STEPS.length - 1)).toFixed(3)}"><i class="track-line"><i class="track-fill"></i></i>${steps}</div>
    <div class="o-items"></div>
    <div class="o-foot"><span class="muted small ship"></span><div><b class="o-total"></b> <a class="chip linkbtn" target="_blank" rel="noopener">Invoice</a></div></div>`;
  card.querySelector('.ono').textContent = order.orderNumber;
  card.querySelector('.odate').textContent = 'Placed on ' + formatDate(order.createdAt);
  card.querySelector('.status').textContent = order.status;
  card.querySelector('.o-total').textContent = formatMoney(order.total);
  card.querySelector('.ship').textContent = 'Deliver to: ' + order.customer.address;
  card.querySelector('.linkbtn').href = '/invoice.html?id=' + order.id;

  const items = card.querySelector('.o-items');
  order.items.forEach((item) => {
    const product = findProduct(item.product);
    const row = make('div', 'o-item');
    row.innerHTML =
      '<span class="thumb"></span><div><b></b><div class="muted small"></div></div><span class="qtyx"></span>';
    if (product) row.querySelector('.thumb').innerHTML = watchSVG(product, item.options);
    row.querySelector('b').textContent = item.name;
    row.querySelector('.muted').textContent = Object.values(item.options).join(' / ');
    row.querySelector('.qtyx').textContent = item.qty + ' × ' + formatMoney(item.price);
    items.append(row);
  });
  return card;
}
