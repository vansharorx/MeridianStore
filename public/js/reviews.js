// reviews.js - the "Reviews & ratings" section of the product page:
// average rating, list of reviews and the form (logged-in users, one review per watch).

let reviewData = { reviews: [], ratingAvg: 0, ratingCount: 0 };
let reviewProductId = null;

async function loadReviews(product) {
  reviewProductId = product.id;
  $('reviewList').innerHTML = '<div class="skeleton-block"></div>';
  $('reviewSummary').innerHTML = '';
  $('reviewFormBox').innerHTML = '';
  try {
    const data = await api('/api/products/' + product.id + '/reviews');
    if (reviewProductId !== product.id) return; // the person already opened another watch
    reviewData = data;
    renderReviewSummary();
    renderReviewForm();
    renderReviewList(false);
  } catch (err) {
    $('reviewList').innerHTML = '';
    const line = make('p', 'message', 'Could not load reviews: ' + err.message);
    $('reviewList').append(line);
  }
}

// average + a bar for each star count
function renderReviewSummary() {
  const box = $('reviewSummary');
  const count = reviewData.ratingCount;
  let bars = '';
  for (let star = 5; star >= 1; star--) {
    const n = reviewData.reviews.filter((r) => r.rating === star).length;
    const share = count ? n / count : 0;
    bars += `<div class="bar-row"><span>${star}★</span><div class="bar"><i style="--w:${share.toFixed(3)}"></i></div><span class="muted">${n}</span></div>`;
  }
  box.innerHTML = `<div class="big-rating"><b>${count ? reviewData.ratingAvg.toFixed(1) : '–'}</b>${starsHtml(reviewData.ratingAvg)}<span class="muted small">${count} ${count === 1 ? 'review' : 'reviews'}</span></div>${bars}`;
  requestAnimationFrame(() => box.classList.add('in')); // the bars grow (CSS)
}

function renderReviewList(slideFirst) {
  const list = $('reviewList');
  list.innerHTML = '';
  if (!reviewData.reviews.length) {
    list.innerHTML = '<p class="muted">No reviews yet. Be the first to review this watch.</p>';
    return;
  }
  reviewData.reviews.forEach((review, i) => {
    const item = make('div', 'review');
    item.innerHTML = `<div class="rhead"><b></b>${starsHtml(review.rating)}<span class="muted small"></span></div><p></p>`;
    item.querySelector('b').textContent = review.userName;
    item.querySelector('.muted').textContent = formatDate(review.createdAt);
    item.querySelector('p').textContent = review.comment;
    if (slideFirst && i === 0) item.classList.add('slide-in'); // the new review slides in
    if (currentUser && (currentUser.role === 'admin' || currentUser.id === review.user)) {
      const del = make('button', 'link-del', 'Delete');
      del.onclick = () => deleteReview(review);
      item.append(del);
    }
    list.append(item);
  });
}

// the form: interactive stars + comment
function renderReviewForm() {
  const box = $('reviewFormBox');
  box.innerHTML = '';
  if (!currentUser) {
    box.innerHTML =
      '<div class="review-note"><p class="muted">Log in to rate this watch.</p><button class="btn-outline" id="reviewLogin" style="max-width:220px">Log in</button></div>';
    $('reviewLogin').onclick = () => openAuth('login', () => loadReviews(currentProduct));
    return;
  }
  if (reviewData.reviews.some((r) => r.user === currentUser.id)) {
    box.innerHTML =
      '<div class="review-note"><p class="muted">You have already reviewed this watch. Thank you!</p></div>';
    return;
  }
  box.innerHTML = `<form class="review-form" novalidate>
      <b>Write a review</b>
      <div class="star-input" role="radiogroup" aria-label="Rating"></div>
      <div class="field"><textarea id="reviewComment" rows="3" placeholder=" " maxlength="500"></textarea><label for="reviewComment">Your comment</label><i class="tick"></i><small class="err"></small></div>
      <p class="message" id="reviewError" role="alert"></p>
      <button class="btn-primary btn-fx" type="submit"><span class="lbl">Submit review</span><i class="spin-ic"></i><svg class="ck" viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></button>
    </form>`;
  const form = box.querySelector('form');
  const stars = form.querySelector('.star-input');
  let rating = 0;
  // five buttons: hovering fills the stars up to the hovered one, clicking keeps the choice
  for (let n = 1; n <= 5; n++) {
    const star = make('button', 'star', '★');
    star.type = 'button';
    star.setAttribute('role', 'radio');
    star.setAttribute('aria-label', n + ' star' + (n > 1 ? 's' : ''));
    star.onmouseenter = () => paint(n);
    star.onfocus = () => paint(n);
    star.onclick = () => {
      rating = n;
      paint(n);
      star.animate([{ transform: 'scale(1.6) rotate(-12deg)' }, { transform: 'none' }], { duration: 320 });
    };
    stars.append(star);
  }
  const paint = (n) => [...stars.children].forEach((s, i) => s.classList.toggle('on', i < n));
  stars.onmouseleave = () => paint(rating);
  stars.onblur = () => paint(rating);
  liveValidate($('reviewComment'), Rules.comment);

  form.onsubmit = async (e) => {
    e.preventDefault();
    $('reviewError').textContent = '';
    if (!rating) {
      $('reviewError').textContent = 'Choose a star rating first';
      Fx.shake(stars);
      return;
    }
    if (!validateAll([[$('reviewComment'), Rules.comment]])) return;
    try {
      let result;
      await Fx.buttonFlow(form.querySelector('button[type=submit]'), async () => {
        result = await api('/api/products/' + reviewProductId + '/reviews', {
          method: 'POST',
          body: { rating: rating, comment: $('reviewComment').value },
        });
      });
      reviewData.reviews.unshift(result.review);
      reviewData.ratingAvg = result.ratingAvg;
      reviewData.ratingCount = result.ratingCount;
      applyRatingToProduct(reviewProductId, result);
      renderReviewSummary();
      renderReviewForm();
      renderReviewList(true);
      toast('Thanks for your review!', 'success');
    } catch (err) {
      $('reviewError').textContent = err.message; // e.g. "You have already reviewed this watch"
      Fx.shake($('reviewError'));
    }
  };
}

async function deleteReview(review) {
  try {
    const result = await api('/api/reviews/' + review.id, { method: 'DELETE' });
    reviewData.reviews = reviewData.reviews.filter((r) => r.id !== review.id);
    reviewData.ratingAvg = result.ratingAvg;
    reviewData.ratingCount = result.ratingCount;
    applyRatingToProduct(reviewProductId, result);
    renderReviewSummary();
    renderReviewForm();
    renderReviewList(false);
    toast('Review deleted');
  } catch (err) {
    toast(err.message, 'error');
  }
}

// keep the cached product and the rating on the page in sync
function applyRatingToProduct(id, summary) {
  const product = findProduct(id);
  if (product) {
    product.ratingAvg = summary.ratingAvg;
    product.ratingCount = summary.ratingCount;
  }
  if (currentProduct && currentProduct.id === id) {
    currentProduct.ratingAvg = summary.ratingAvg;
    currentProduct.ratingCount = summary.ratingCount;
    $('productRating').innerHTML = ratingLine(currentProduct, true);
  }
}
