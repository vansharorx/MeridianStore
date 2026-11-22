// utils.js - tiny helpers used by every other script.

// Shortcut for document.getElementById
function $(id) {
  return document.getElementById(id);
}

// Wait for some milliseconds: await sleep(300)
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 4500 -> ₹4,500
function formatMoney(number) {
  return '₹' + Math.round(number).toLocaleString('en-IN');
}

// "2026-11-14T10:00:00Z" -> "14 Nov 2026"
function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Keep a number between a minimum and a maximum
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Make a DOM element: make('div', 'card', 'text')
function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// Talk to the server and return the JSON answer.
// V3: the JWT token (saved at login) is sent automatically in the Authorization header.
// If the server replies with an error status we throw, so the caller can show the message.
//   api('/api/products')                                        -> GET
//   api('/api/orders', { method: 'POST', body: { ... } })       -> POST with JSON
async function api(url, options) {
  options = options || {};
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('meridian_token');
  if (token) headers.Authorization = 'Bearer ' + token;

  let response;
  try {
    response = await fetch(url, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (err) {
    throw new Error('Cannot reach the server. Please check your connection.');
  }

  let data = {};
  try {
    data = await response.json();
  } catch (err) {
    // the body was not JSON
  }

  if (!response.ok) {
    const error = new Error(data.error || 'Request failed (' + response.status + ')');
    error.status = response.status;
    error.details = data.details;
    // a 401 while we hold a token means the login has expired
    if (response.status === 401 && token && typeof handleExpiredSession === 'function') handleExpiredSession();
    throw error;
  }
  return data;
}

// Stars like ★★★★☆ drawn with CSS: --r is the rating (0 to 5)
function starsHtml(rating) {
  return '<span class="stars" style="--r:' + (rating || 0) + '" aria-hidden="true">★★★★★</span>';
}

// "★★★★☆ 4.5 (2 reviews)" or "No reviews yet"
function ratingLine(product, long) {
  if (!product.ratingCount) return '<span class="muted small">No reviews yet</span>';
  const word = long ? (product.ratingCount === 1 ? ' review' : ' reviews') : '';
  return (
    starsHtml(product.ratingAvg) +
    '<span class="small"><b>' +
    product.ratingAvg.toFixed(1) +
    '</b> (' +
    product.ratingCount +
    word +
    ')</span>'
  );
}

// "Only 2 left" / "Out of stock" / "In stock" label for a product
function stockInfo(product) {
  if (product.stock < 1) return { text: 'Out of stock', cls: 'out' };
  if (product.stock <= 3) return { text: 'Only ' + product.stock + ' left', cls: 'low' };
  return { text: product.stock + ' in stock', cls: 'ok' };
}
