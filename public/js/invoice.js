// invoice.js - loads ONE order from the API and draws a printable invoice.
// The order is protected: only its owner (or an admin) can open it, using the saved JWT token.
const params = new URLSearchParams(location.search);
const orderId = params.get('id');
const sheet = document.getElementById('sheet');

function money(n) {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}
function dateText(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function showMessage(text) {
  sheet.innerHTML = '';
  const p = el('p', 'state error', text);
  const link = el('a', '', 'Go to the shop');
  link.href = '/';
  sheet.append(p, link);
}

async function loadInvoice() {
  const token = localStorage.getItem('meridian_token');
  if (!orderId) return showMessage('No order selected.');
  if (!token) return showMessage('Please log in on the shop first, then open the invoice again.');
  try {
    const response = await fetch('/api/orders/' + encodeURIComponent(orderId), {
      headers: { Authorization: 'Bearer ' + token },
    });
    const order = await response.json();
    if (!response.ok) throw new Error(order.error || 'Could not load the invoice');
    draw(order);
  } catch (err) {
    showMessage(err.message);
  }
}

function draw(order) {
  sheet.innerHTML = '';
  const top = el('div', 'top');
  top.append(el('div', 'brand', 'MERIDIAN'));
  const title = el('h1', '', 'INVOICE');
  title.append(el('br'), el('small', '', order.orderNumber));
  top.append(title);

  const meta = el('div', 'meta');
  const billTo = el('div');
  billTo.append(el('small', '', 'Billed to'), el('p', '', order.customer.name), el('p', '', order.customer.address));
  if (order.customer.phone) billTo.append(el('p', '', order.customer.phone));
  if (order.user && order.user.email) billTo.append(el('p', '', order.user.email));
  const info = el('div');
  info.append(el('small', '', 'Invoice date'), el('p', '', dateText(order.createdAt)));
  info.append(el('small', '', 'Order status'));
  info.append(el('span', 'status', order.status));
  meta.append(billTo, info);

  const table = el('table');
  table.innerHTML =
    '<thead><tr><th>Watch</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead>';
  const body = el('tbody');
  order.items.forEach((item) => {
    const tr = el('tr');
    const name = el('td');
    name.append(el('div', '', item.name), el('div', 'opt', Object.values(item.options).join(' / ')));
    tr.append(
      name,
      el('td', 'num', String(item.qty)),
      el('td', 'num', money(item.price)),
      el('td', 'num', money(item.price * item.qty))
    );
    body.append(tr);
  });
  table.append(body);

  const totals = el('div', 'totals');
  const row = (label, value, cls) => {
    const d = el('div', cls || '');
    d.append(el('span', '', label), el('b', '', value));
    totals.append(d);
  };
  row('Subtotal', money(order.subtotal));
  if (order.discount) row('Discount (' + order.couponCode + ')', '−' + money(order.discount));
  row('Delivery', order.shipping ? money(order.shipping) : 'Free');
  row('Total', money(order.total), 'grand');

  sheet.append(
    top,
    meta,
    table,
    totals,
    el('p', 'thanks', 'Thank you for shopping with Meridian. All watches carry a 2-year warranty.')
  );
  document.getElementById('printButton').disabled = false;
  document.title = 'Invoice ' + order.orderNumber;
}

document.getElementById('printButton').onclick = () => window.print();
loadInvoice();
