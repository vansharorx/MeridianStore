


function $(id) {
  return document.getElementById(id);
}


function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}


function formatMoney(number) {
  return '₹' + Math.round(number).toLocaleString('en-IN');
}


function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}


function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}


function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}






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

  }

  if (!response.ok) {
    const error = new Error(data.error || 'Request failed (' + response.status + ')');
    error.status = response.status;
    error.details = data.details;

    if (response.status === 401 && token && typeof handleExpiredSession === 'function') handleExpiredSession();
    throw error;
  }
  return data;
}


function starsHtml(rating) {
  return '<span class="stars" style="--r:' + (rating || 0) + '" aria-hidden="true">★★★★★</span>';
}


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


function stockInfo(product) {
  if (product.stock < 1) return { text: 'Out of stock', cls: 'out' };
  if (product.stock <= 3) return { text: 'Only ' + product.stock + ' left', cls: 'low' };
  return { text: product.stock + ' in stock', cls: 'ok' };
}
