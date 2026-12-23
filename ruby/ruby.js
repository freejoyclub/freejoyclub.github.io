// Shared script for every Ruby Flows page

// Menu
const menuBtn = document.querySelector('.menu-btn');
const menu = document.getElementById('menu');

function setMenu(open) {
  menu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', open);
}

menuBtn.addEventListener('click', () => setMenu(menu.hidden));
document.addEventListener('click', e => { if (!e.target.closest('.menu-bar')) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); }
});

// Copy buttons. If the browser blocks copying, the text is highlighted instead
document.querySelectorAll('[data-copy]').forEach(btn => {
  const label = btn.textContent;
  let reset;
  btn.addEventListener('click', async () => {
    const source = document.getElementById(btn.dataset.copy);
    let done = 'Copied';
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
    } catch {
      getSelection().selectAllChildren(source);
      done = 'Selected';
    }
    btn.textContent = done;
    btn.setAttribute('aria-live', 'polite');
    clearTimeout(reset);
    reset = setTimeout(() => { btn.textContent = label; }, 2500);
  });
});

// Contact popup: copy the address, open the email app, or go to Instagram
const contact = document.getElementById('contact');

document.querySelectorAll('[data-contact]').forEach(link => {
  link.addEventListener('click', e => {
    if (!contact.showModal) return; // very old browsers: just open the email app
    e.preventDefault();
    document.getElementById('contact-title').textContent = link.dataset.contact;
    document.getElementById('contact-go').href = link.href;
    document.getElementById('contact-social').hidden = 'emailOnly' in link.dataset;
    contact.showModal();
  });
});

document.getElementById('contact-close').addEventListener('click', () => contact.close());
contact.addEventListener('click', e => {
  const box = contact.getBoundingClientRect();
  if (e.clientX && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) contact.close();
});

// Newer browsers run the scroll effects from ruby.css; the scripts below are for the others
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const cssScroll = window.CSS && CSS.supports('animation-timeline: scroll()') && !calm.matches;

// Parallax: big photos drift slower than the page
const drifters = [...document.querySelectorAll('[data-drift]')];

drifters.forEach(el => el.style.setProperty('--drift', `${1200 * (Number(el.dataset.drift) || 0.35)}px`));

if (drifters.length && !cssScroll && !calm.matches) {
  let queued = false;
  const drift = () => {
    queued = false;
    drifters.forEach(el => {
      const speed = Number(el.dataset.drift) || 0.35;
      el.style.transform = `translate3d(0, ${Math.min(Math.max(scrollY, 0), 1200) * speed}px, 0)`;
    });
  };
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(drift); }
  }, { passive: true });
  drift();
}


// Home: the logo in the photo shrinks into the top bar on scroll, and its lettering fades out
const heroLogo = document.querySelector('.hero-logo');

if (heroLogo) {
  const lotus = document.querySelector('.top-logo');
  const lettering = heroLogo.querySelector('img');
  const docked = document.querySelector('.docked');
  let start, height, small, rest, travel, queued = false;

  const place = () => {
    queued = false;
    const y = Math.max(scrollY, 0);
    const p = Math.min(y / travel, 1);
    const scale = calm.matches && p < 1 ? 1 : 1 - (1 - small) * p;
    const bottom = start + height - Math.min(y, travel); // keeps pace with the page
    lotus.style.transform = `translateY(${bottom - height * scale}px) scale(${scale})`;
    lettering.style.opacity = Math.max(1 - p * 1.3, 0);
    lotus.firstElementChild.style.opacity = p < 1 ? 1 : 0;
    docked.style.opacity = p < 1 ? 0 : 1;
  };

  const measure = () => {
    const bar = document.querySelector('.menu-bar').offsetHeight;
    height = lotus.offsetHeight;
    small = (bar > 60 ? 74 : 64) / lotus.offsetWidth;
    rest = (bar - height * small) / 2;
    start = heroLogo.getBoundingClientRect().top + scrollY;
    travel = start + height - rest - height * small;
    const home = document.body.style;
    home.setProperty('--start', `${start}px`);
    home.setProperty('--rest', `${rest}px`);
    home.setProperty('--small', small);
    home.setProperty('--travel', `${travel}px`);
    if (!cssScroll) place();
  };

  if (!cssScroll) addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(place); }
  }, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.querySelector('.hero'));
  measure();
}

// Page color: slowly drifts between two maroons in steps too small to see.
// Only the steps cost any work, so scrolling stays smooth
if (!calm.matches) {
  const light = [58, 13, 24], dark = [44, 10, 20], STEPS = 14;
  let step = 0, way = 1;
  const shift = () => {
    step += way;
    const rgb = light.map((c, i) => Math.round(c + (dark[i] - c) * step / STEPS));
    document.documentElement.style.setProperty('--page', `rgb(${rgb})`);
    const done = step === 0 || step === STEPS;
    if (done) way = -way;
    setTimeout(shift, done ? 6000 : 150);
  };
  setTimeout(shift, 6000);
}

// Ask before opening a studio's site or app page
const leave = document.getElementById('leave');
const leaveGo = document.getElementById('leave-go');

document.querySelectorAll('a[data-site]').forEach(link => {
  link.addEventListener('click', e => {
    if (!leave.showModal) return; // very old browsers: just follow the link
    e.preventDefault();
    document.getElementById('leave-title').textContent = `Go to the ${link.dataset.site} site?`;
    document.getElementById('leave-detail').textContent = link.dataset.detail || 'This opens in a new tab.';
    leaveGo.href = link.href;
    leave.showModal();
  });
});

leaveGo.addEventListener('click', () => leave.close());
document.getElementById('leave-cancel').addEventListener('click', () => leave.close());
leave.addEventListener('click', e => { if (e.target === leave) leave.close(); }); // click outside the box

// Studio maps: hover a studio for a quick look, or click its address
if (document.getElementById('map')) {
  const mapBox = document.getElementById('map');
  const mapFrame = document.getElementById('map-frame');
  const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let mapTimer = null;

  function fillMap(studio) {
    const link = studio.querySelector('.address');
    if (mapBox.dataset.showing === link.href) return; // already loaded
    mapBox.dataset.showing = link.href;
    const place = new URL(link.href).searchParams.get('query');
    const zoom = innerWidth < 500 ? 9 : 10; // wide enough to show Milwaukee
    mapFrame.src = `https://www.google.com/maps?q=${encodeURIComponent(place)}&z=${zoom}&output=embed`;
    document.getElementById('map-name').textContent = studio.querySelector('h3').textContent;
    document.getElementById('map-address').textContent = link.innerText.replace(/\s*\n\s*/g, ', ');
    document.getElementById('map-go').href = link.href;
  }

  function closeMap() {
    clearTimeout(mapTimer);
    if (mapBox.open) mapBox.close();
    mapBox.classList.remove('hovering');
    mapBox.style.left = mapBox.style.top = '';
  }

  function hoverMap(studio) {
    if (mapBox.matches(':modal') || leave.open) return;
    fillMap(studio);
    mapBox.classList.add('hovering');
    mapBox.setAttribute('open', ''); // shows it without moving keyboard focus
    const card = studio.getBoundingClientRect();
    const box = mapBox.getBoundingClientRect();
    const left = card.left + card.width / 2 - box.width / 2;
    const above = card.top - box.height;
    mapBox.style.left = Math.max(12, Math.min(left, innerWidth - box.width - 12)) + 'px';
    mapBox.style.top = (above > 8 ? above : Math.min(card.bottom, innerHeight - box.height - 8)) + 'px';
  }

  function leaveMapSoon() {
    clearTimeout(mapTimer);
    mapTimer = setTimeout(() => { if (!mapBox.matches(':modal')) closeMap(); }, 300);
  }

  document.querySelectorAll('.studio').forEach(studio => {
    if (canHover) {
      studio.addEventListener('mouseenter', () => {
        clearTimeout(mapTimer);
        mapTimer = setTimeout(() => hoverMap(studio), 300);
      });
      studio.addEventListener('mouseleave', leaveMapSoon);
    }
    studio.querySelector('.address').addEventListener('click', e => {
      if (!mapBox.showModal) return; // very old browsers: open Google Maps
      e.preventDefault();
      closeMap();
      fillMap(studio);
      mapBox.showModal();
    });
    // Booking links open their own box, so put the map away first
    studio.querySelectorAll('a[data-site]').forEach(a => a.addEventListener('click', closeMap));
  });

  mapBox.addEventListener('mouseenter', () => clearTimeout(mapTimer));
  mapBox.addEventListener('mouseleave', leaveMapSoon);
  mapBox.addEventListener('click', e => { if (e.target === mapBox && mapBox.matches(':modal')) closeMap(); });
  document.getElementById('map-close').addEventListener('click', closeMap);
  addEventListener('scroll', () => { if (mapBox.classList.contains('hovering')) closeMap(); }, { passive: true });
}

// Photo gallery: rotates every 5 seconds, and follows your finger when swiped
if (document.querySelector('.gallery')) {
  const gallery = document.querySelector('.gallery');
  const slides = [...document.querySelectorAll('.slide')];
  const openPhoto = document.getElementById('open-photo');
  const photoBox = document.getElementById('photo');
  const total = slides.length;
  const stillMode = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const AUTO_SPEED = 1300; // slow glide, in milliseconds
  const FAST_SPEED = 280;  // chevrons and swipes
  let position = 0;  // which photo is centered; 1.5 means halfway between two
  let target = 0;    // where it is heading
  let timer = null;
  let frame = null;

  // Place every photo for the current position
  function draw() {
    slides.forEach((slide, i) => {
      let away = ((i - position) % total + total) % total; // steps from center
      if (away > total / 2) away -= total;                 // left side is negative
      const far = Math.min(Math.abs(away), 2);
      const near = Math.min(far, 1);   // 0 = center, 1 = side
      const back = Math.max(far - 1, 0); // 0 = side, 1 = hidden behind
      const shift = Math.sign(away) * (near - back);
      slide.style.transform = `translateX(calc(var(--spread) * ${shift})) scale(${1 - 0.2 * near - 0.2 * back})`;
      slide.style.opacity = 1 - 0.4 * near - 0.6 * back;
      slide.style.zIndex = far < 0.5 ? 3 : far < 1.5 ? 2 : 1;
      slide.setAttribute('aria-hidden', far >= 0.5);
    });
  }

  // Move to a photo. A new move takes over from the last one, so they never pile up
  function glideTo(n, speed) {
    cancelAnimationFrame(frame);
    target = n;
    const from = position;
    const start = performance.now();
    const auto = speed === AUTO_SPEED;
    const tick = now => {
      const t = stillMode ? 1 : Math.min(Math.max((now - start) / speed, 0), 1);
      const eased = auto ? (1 - Math.cos(Math.PI * t)) / 2 : 1 - (1 - t) ** 3;
      position = from + (n - from) * eased;
      draw();
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  function startTimer() {
    clearInterval(timer);
    timer = setInterval(() => glideTo(target + 1, AUTO_SPEED), 5000);
  }

  function pause() {
    clearInterval(timer);
    timer = null;
  }

  function step(by) {
    glideTo(target + by, FAST_SPEED);
    if (timer) startTimer(); // restart the 5 seconds
  }

  document.getElementById('prev').addEventListener('click', () => step(-1));
  document.getElementById('next').addEventListener('click', () => step(1));

  // Click the center photo to enlarge it. The gallery stays paused afterwards
  openPhoto.addEventListener('click', () => {
    pause();
    const n = Math.round(position);
    glideTo(n, FAST_SPEED);
    const slide = slides[(n % total + total) % total];
    if (!photoBox.showModal) return; // very old browsers: just pause
    const big = photoBox.querySelector('img');
    big.src = slide.src;
    big.alt = slide.alt;
    photoBox.showModal();
  });
  photoBox.addEventListener('click', () => photoBox.close());

  // Swipe: photos track the finger, then settle in the direction and speed of the flick
  let drag = null;
  let swiped = false;

  gallery.addEventListener('pointerdown', e => {
    swiped = false;
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    drag = { id: e.pointerId, x: e.clientX, from: position, lastX: e.clientX, lastTime: e.timeStamp, velocity: 0 };
  });

  gallery.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = e.clientX - drag.x;
    if (!swiped && Math.abs(moved) < 8) return; // still just a tap
    if (!swiped) {
      swiped = true;
      cancelAnimationFrame(frame);
      drag.from = position;
      clearInterval(timer); // hold the auto-rotate while swiping
    }
    const photo = slides[0].offsetWidth * 0.92; // finger distance for one photo
    const gap = e.timeStamp - drag.lastTime;
    if (gap > 0) drag.velocity = 0.6 * (e.clientX - drag.lastX) / gap / photo + 0.4 * drag.velocity;
    drag.lastX = e.clientX;
    drag.lastTime = e.timeStamp;
    position = drag.from - moved / photo;
    draw();
  });

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { from, velocity, lastTime } = drag;
    drag = null;
    if (!swiped) return;
    const flick = e.timeStamp - lastTime < 80 ? velocity : 0; // finger stopped first: no flick
    let stop = Math.round(position - flick * 150);
    const start = Math.round(from);
    if (stop === start && Math.abs(flick * 150) > 0.05) stop = start - Math.sign(flick); // a short quick flick still counts
    const reach = Math.max(1, Math.round(Math.abs(position - from))); // one photo per swipe, more only if dragged further
    stop = Math.min(Math.max(stop, start - reach), start + reach);
    glideTo(stop, FAST_SPEED);
    if (timer) startTimer();
  }

  gallery.addEventListener('pointerup', endDrag);
  gallery.addEventListener('pointercancel', endDrag);

  // A swipe that starts on a chevron shouldn't also press it
  gallery.addEventListener('click', e => {
    if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; }
  }, true);

  draw();

  // Visitors who turn off motion on their device get a still gallery
  if (!stillMode) startTimer();
}


// Schedules: click a class to open its details, with the Book button inside
let openClass = null;
const week = document.querySelector('.week');
const wideWeek = matchMedia('(min-width: 961px)');

function closeClass() {
  if (!openClass) return;
  const box = document.getElementById(openClass.getAttribute('aria-controls'));
  box.hidden = true;
  openClass.after(box); // put it back under its class
  openClass.setAttribute('aria-expanded', 'false');
  openClass = null;
}

document.querySelectorAll('button.event').forEach(btn => {
  btn.addEventListener('click', () => {
    const wasOpen = btn === openClass;
    closeClass();
    if (wasOpen) return;
    const box = document.getElementById(btn.getAttribute('aria-controls'));
    if (week && wideWeek.matches) week.append(box); // full width, below the week
    box.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    openClass = btn;
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'nearest' });
  });
});

document.querySelectorAll('.event-close').forEach(btn => {
  btn.addEventListener('click', () => {
    const from = openClass;
    closeClass();
    from.focus();
  });
});

// Click anywhere else to close it (the "Go to site?" box doesn't count)
document.addEventListener('click', e => {
  if (openClass && !e.target.closest('.event, .event-details, dialog')) closeClass();
});

wideWeek.addEventListener('change', closeClass);

// Class filters
const classes = [...document.querySelectorAll('[data-class]')];

if (classes.length) {
  const toggle = document.querySelector('.filter-toggle');
  const panel = document.getElementById('filter-panel');
  const clear = document.querySelector('.filter-clear');
  const boxes = [...panel.querySelectorAll('input')];

  function applyFilters() {
    const picked = group => boxes.filter(b => b.name === group && b.checked).map(b => b.value);
    const heat = picked('heat'), place = picked('place');
    let shown = 0;
    classes.forEach(c => {
      const match = heat.includes(c.dataset.heat) && place.includes(c.dataset.place);
      c.hidden = !match;
      if (match) shown++;
    });
    const hasClass = day => day.querySelector('[data-class]:not([hidden])');
    document.querySelectorAll('.day').forEach(day => day.classList.toggle('empty', !hasClass(day)));
    document.querySelectorAll('.day-block').forEach(day => { day.hidden = !hasClass(day); });
    const filtered = boxes.some(b => !b.checked);
    document.querySelector('.filter-status').hidden = !filtered;
    document.querySelector('.filter-count').textContent = filtered ? `${shown} of ${classes.length}` : '';
    document.querySelector('.no-match').hidden = shown > 0;
    if (openClass && openClass.closest('[data-class]').hidden) closeClass();
  }

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', !panel.hidden);
  });
  boxes.forEach(b => b.addEventListener('change', applyFilters));
  clear.addEventListener('click', () => { boxes.forEach(b => { b.checked = true; }); applyFilters(); toggle.focus(); });
  applyFilters(); // some browsers remember ticks after a refresh
}
