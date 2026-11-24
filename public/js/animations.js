






const Fx = {};


Fx.reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
Fx.wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const finePointer = window.matchMedia('(hover:hover) and (pointer:fine)').matches;





Fx.toast = function (text, type) {
  const box = $('toasts');
  const toast = make('div', 'toast ' + (type || ''));
  toast.append(make('span', 'toast-text', text));
  const bar = make('i', 'toast-bar');
  toast.append(bar);
  box.append(toast);
  while (box.children.length > 4) box.firstChild.remove();

  const life = type === 'error' ? 4500 : 3000;
  bar.style.animationDuration = life + 'ms';
  requestAnimationFrame(() => toast.classList.add('show'));

  const close = () => {
    clearTimeout(timer);
    toast.classList.remove('show');
    toast.classList.add('leave');
    setTimeout(() => toast.remove(), 400);
  };
  const timer = setTimeout(close, life);
  toast.onclick = close;
};

function toast(text, type) {
  Fx.toast(text, type);
}





Fx.countTo = function (el, to, options) {
  options = options || {};
  const format = options.format || ((n) => String(Math.round(n)));
  const from = options.from !== undefined ? options.from : Number(el.dataset.val || 0);
  el.dataset.val = to;
  cancelAnimationFrame(el._count);
  if (Fx.reduced() || from === to) {
    el.textContent = format(to);
    return;
  }
  const duration = options.duration || 800;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(from + (to - from) * eased);
    if (t < 1) el._count = requestAnimationFrame(step);
  };
  el._count = requestAnimationFrame(step);
};




const CONFETTI_COLORS = ['#e4b94e', '#f6e3a1', '#ffffff', '#8fa6ff', '#c4213a', '#2d4b8f'];

Fx.confetti = function (x, y, amount) {
  if (Fx.reduced()) return;
  const layer = make('div', 'fx-layer');
  document.body.append(layer);
  const count = amount || 46;
  for (let i = 0; i < count; i++) {
    const piece = make('i', 'confetti');
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.left = x + 'px';
    piece.style.top = y + 'px';
    layer.append(piece);
    const angle = Math.random() * Math.PI * 2;
    const speed = 90 + Math.random() * 220;
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed - 120;
    piece.animate(
      [
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        {
          transform: `translate(${dx * 0.6}px,${dy * 0.6}px) rotate(${Math.random() * 360}deg)`,
          opacity: 1,
          offset: 0.45,
        },
        { transform: `translate(${dx}px,${dy + 260}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' }
    );
  }
  setTimeout(() => layer.remove(), 2000);
};

Fx.confettiFrom = function (el, amount) {
  const r = el.getBoundingClientRect();
  Fx.confetti(r.left + r.width / 2, r.top + r.height / 2, amount);
};


Fx.burst = function (el) {
  if (Fx.reduced()) return;
  const r = el.getBoundingClientRect();
  const layer = make('div', 'fx-layer');
  document.body.append(layer);
  for (let i = 0; i < 10; i++) {
    const dot = make('i', 'particle');
    dot.style.left = r.left + r.width / 2 + 'px';
    dot.style.top = r.top + r.height / 2 + 'px';
    layer.append(dot);
    const angle = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 22 + Math.random() * 16;
    dot.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(.2)`,
          opacity: 0,
        },
      ],
      { duration: 650, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }
    );
  }
  setTimeout(() => layer.remove(), 800);
};




document.addEventListener('pointerdown', (e) => {
  if (Fx.reduced()) return;
  const target = e.target.closest('.btn-light,.btn-primary,.btn-outline,.chip,.pg,.tile');
  if (!target || target.disabled) return;
  const r = target.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2;
  const ripple = make('span', 'ripple');
  ripple.style.width = ripple.style.height = size + 'px';
  ripple.style.left = e.clientX - r.left - size / 2 + 'px';
  ripple.style.top = e.clientY - r.top - size / 2 + 'px';
  target.append(ripple);
  setTimeout(() => ripple.remove(), 650);
});




if (finePointer) {
  let mx = 0,
    my = 0,
    pending = false;
  document.addEventListener('mousemove', (e) => {
    mx = e.clientX;
    my = e.clientY;
    if (pending || Fx.reduced()) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      document.querySelectorAll('.btn-light,.btn-primary,.btn-outline').forEach((b) => {
        if (b.disabled || b.closest('[hidden]') || b.offsetParent === null) return;
        const r = b.getBoundingClientRect();
        const cx = r.left + r.width / 2,
          cy = r.top + r.height / 2;
        const near = mx > r.left - 60 && mx < r.right + 60 && my > r.top - 60 && my < r.bottom + 60;
        if (near)
          b.style.transform = `translate(${clamp((mx - cx) * 0.12, -8, 8)}px,${clamp((my - cy) * 0.25, -6, 6)}px)`;
        else if (b.style.transform) b.style.transform = '';
      });
    });
  });
}




if (finePointer) {
  let tiltPending = false,
    tiltEvent = null;
  document.addEventListener('mousemove', (e) => {
    tiltEvent = e;
    if (tiltPending || Fx.reduced()) return;
    tiltPending = true;
    requestAnimationFrame(() => {
      tiltPending = false;
      const stage = tiltEvent.target.closest && tiltEvent.target.closest('.card .stage');
      if (!stage) return;
      const r = stage.getBoundingClientRect();
      const px = (tiltEvent.clientX - r.left) / r.width,
        py = (tiltEvent.clientY - r.top) / r.height;
      stage.style.setProperty('--ry', ((px - 0.5) * 16).toFixed(2) + 'deg');
      stage.style.setProperty('--rx', ((0.5 - py) * 16).toFixed(2) + 'deg');
      stage.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      stage.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    });
  });
  document.addEventListener('mouseout', (e) => {
    const stage = e.target.closest && e.target.closest('.card .stage');
    if (stage && !stage.contains(e.relatedTarget)) {
      stage.style.setProperty('--ry', '0deg');
      stage.style.setProperty('--rx', '0deg');
    }
  });
}






Fx.buttonFlow = async function (btn, work) {
  if (btn.classList.contains('busy') || btn.classList.contains('ok')) return;
  btn.classList.add('busy');
  try {
    await Promise.all([work ? work() : null, Fx.wait(Fx.reduced() ? 0 : 550)]);
  } catch (err) {
    btn.classList.remove('busy');
    throw err;
  }
  btn.classList.remove('busy');
  btn.classList.add('ok');
  await Fx.wait(1300);
  btn.classList.remove('ok');
};




Fx.shake = function (el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
};




Fx.layers = [];

Fx.openModal = function (modal, focusSelector) {
  modal._returnFocus = document.activeElement;
  modal.hidden = false;
  document.body.classList.add('lock');
  requestAnimationFrame(() => modal.classList.add('open'));
  const closer = () => Fx.closeModal(modal);
  modal._closer = closer;
  Fx.layers.push(closer);
  const focusEl = focusSelector && modal.querySelector(focusSelector);
  if (focusEl) setTimeout(() => focusEl.focus({ preventScroll: true }), 250);
  modal.onclick = (e) => {
    if (e.target === modal || e.target.closest('[data-close]')) closer();
  };
};

Fx.closeModal = function (modal) {
  if (modal.hidden) return;
  modal.classList.remove('open');
  Fx.layers = Fx.layers.filter((fn) => fn !== modal._closer);
  setTimeout(
    () => {
      modal.hidden = true;
      if (!Fx.layers.length) document.body.classList.remove('lock');
      if (modal._returnFocus && modal._returnFocus.focus) modal._returnFocus.focus({ preventScroll: true });
    },
    Fx.reduced() ? 0 : 280
  );
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && Fx.layers.length) {
    Fx.layers[Fx.layers.length - 1]();
  }
});




Fx.setTheme = function (dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  localStorage.setItem('theme', dark ? 'dark' : 'light');
};
Fx.toggleTheme = function (button) {
  const dark = document.documentElement.getAttribute('data-theme') !== 'dark';
  if (document.startViewTransition && !Fx.reduced()) {

    const r = button.getBoundingClientRect();
    const x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = document.startViewTransition(() => Fx.setTheme(dark));
    transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
      );
    });
  } else {

    document.documentElement.classList.add('theme-fade');
    Fx.setTheme(dark);
    setTimeout(() => document.documentElement.classList.remove('theme-fade'), 600);
  }
};







Fx.startClock = function () {
  setInterval(() => {
    const t = clockAngles();
    document
      .querySelectorAll('.hand-h')
      .forEach((g) => g.setAttribute('transform', `rotate(${t.h.toFixed(1)} 100 150)`));
    document
      .querySelectorAll('.hand-m')
      .forEach((g) => g.setAttribute('transform', `rotate(${t.m.toFixed(1)} 100 150)`));
    document
      .querySelectorAll('.hero-h')
      .forEach((g) => g.setAttribute('transform', `rotate(${t.h.toFixed(1)} 200 200)`));
    document
      .querySelectorAll('.hero-m')
      .forEach((g) => g.setAttribute('transform', `rotate(${t.m.toFixed(1)} 200 200)`));
    if (Fx.reduced())
      document
        .querySelectorAll('.hero-s')
        .forEach((g) => g.setAttribute('transform', `rotate(${t.s.toFixed(1)} 200 200)`));
  }, 1000);

  let last = 0;
  function sweep(now) {
    requestAnimationFrame(sweep);
    if (Fx.reduced() || now - last < 50) return;
    const hero = $('hero');
    if (!hero || hero.hidden || $('shop').hidden || window.scrollY > innerHeight * 0.5) return;
    last = now;
    const hand = hero.querySelector('.hero-s');
    if (hand) hand.setAttribute('transform', `rotate(${clockAngles().s.toFixed(1)} 200 200)`);
  }
  requestAnimationFrame(sweep);
};




Fx.rotatable = function (stage) {
  let rx = 0,
    ry = 0,
    tx = 0,
    ty = 0,
    dragging = false,
    startX = 0,
    startY = 0,
    running = false;

  function loop() {
    rx += (tx - rx) * 0.14;
    ry += (ty - ry) * 0.14;
    stage.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    stage.style.setProperty('--ry', ry.toFixed(2) + 'deg');
    if (dragging || Math.abs(tx - rx) > 0.05 || Math.abs(ty - ry) > 0.05) requestAnimationFrame(loop);
    else running = false;
  }
  const kick = () => {
    if (!running) {
      running = true;
      requestAnimationFrame(loop);
    }
  };

  stage.addEventListener('pointerdown', (e) => {
    if (Fx.reduced()) return;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
    kick();
  });
  stage.addEventListener('pointermove', (e) => {
    if (Fx.reduced()) return;
    if (dragging) {
      ty = clamp((e.clientX - startX) * 0.4, -45, 45);
      tx = clamp((startY - e.clientY) * 0.3, -28, 28);
    } else if (e.pointerType === 'mouse') {
      const r = stage.getBoundingClientRect();
      ty = ((e.clientX - r.left) / r.width - 0.5) * 14;
      tx = (0.5 - (e.clientY - r.top) / r.height) * 10;
    }
    kick();
  });
  const release = () => {
    dragging = false;
    stage.classList.remove('dragging');
    tx = ty = 0;
    kick();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', () => {
    if (!dragging) {
      tx = ty = 0;
      kick();
    }
  });
};




Fx.heroParallax = function () {
  if (!finePointer) return;
  const hero = $('hero');
  let pending = false,
    ex = 0,
    ey = 0;
  hero.addEventListener('mousemove', (e) => {
    ex = e.clientX / innerWidth - 0.5;
    ey = e.clientY / innerHeight - 0.5;
    if (pending || Fx.reduced()) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const h1 = hero.querySelector('.intro h1'),
        p = hero.querySelector('.intro p');
      if (h1)
        h1.style.transform = `translate3d(${-ex * 18}px,${-ey * 10}px,0) rotateY(${ex * 5}deg) rotateX(${-ey * 4}deg)`;
      if (p) p.style.transform = `translate3d(${-ex * 9}px,${-ey * 5}px,0)`;
    });
  });
  hero.addEventListener('mouseleave', () => {
    hero.querySelectorAll('.intro h1,.intro p').forEach((el) => (el.style.transform = ''));
  });
};




Fx.skeletons = function (grid, count) {
  grid.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const sk = make('div', 'card skeleton');
    sk.innerHTML = '<div class="stage"></div><i class="sk-line"></i><i class="sk-line short"></i>';
    grid.append(sk);
  }
};


Fx.leaveCards = async function (grid) {
  const cards = [...grid.querySelectorAll('.card')];
  if (!cards.length || Fx.reduced()) return;
  const jobs = cards.slice(0, 12).map(
    (card, i) =>
      card.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(-10px) scale(.97)' },
        ],
        { duration: 200, delay: i * 25, easing: 'ease-in', fill: 'forwards' }
      ).finished
  );
  await Promise.all(jobs);
};




Fx.fly = function (fromEl, toEl, onDone) {
  const svg = fromEl && fromEl.querySelector('.watch');
  if (!svg || Fx.reduced()) {
    if (onDone) onDone();
    return;
  }
  const from = svg.getBoundingClientRect(),
    to = toEl.getBoundingClientRect();
  const clone = svg.cloneNode(true);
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
  document.body.append(clone);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  clone.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) scale(.18)`, opacity: 0.6 },
    ],
    { duration: 650, easing: 'cubic-bezier(.5,0,.3,1)' }
  ).onfinish = () => {
    clone.remove();
    if (onDone) onDone();
  };
};




Fx.initBackToTop = function () {
  const button = $('toTop');
  button.onclick = () => window.scrollTo({ top: 0, behavior: Fx.reduced() ? 'auto' : 'smooth' });
  Fx.updateBackToTop = () => button.classList.toggle('show', window.scrollY > 700);
};
Fx.updateBackToTop = () => {};
