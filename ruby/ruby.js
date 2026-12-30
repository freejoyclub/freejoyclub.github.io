// Shared script for every Ruby Flows page

// Menu
const menuBtn = document.querySelector('.menu-btn');
const menu = document.getElementById('menu');

// Grows from its button and shrinks back into it (looks are in ruby.css)
const menuOpen = () => menuBtn.getAttribute('aria-expanded') === 'true';

function setMenu(open) {
  if (open === menuOpen()) return;
  menuBtn.setAttribute('aria-expanded', open);
  menu.classList.toggle('is-closing', !open);
  if (open) { menu.hidden = false; return; }
  searchInput.blur();
  const running = menu.getAnimations ? menu.getAnimations().map(a => a.finished) : [];
  Promise.allSettled(running).then(() => {
    if (menuOpen()) return; // opened again before it finished closing
    menu.hidden = true;
    menu.classList.remove('is-closing');
    clearSearch();
    searchUp(false);
  });
}

menuBtn.addEventListener('click', () => setMenu(!menuOpen()));
document.addEventListener('click', e => { if (!e.target.closest('.menu-bar')) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menuOpen()) { setMenu(false); menuBtn.focus(); }
});

// Search at the bottom of the menu. Its list of pages (search.js) loads the first time someone uses it
const links = document.createElement('div');
links.className = 'menu-links';
links.append(...menu.childNodes);
const results = document.createElement('div');
results.className = 'menu-results';
results.hidden = true;
const searchForm = document.createElement('form');
searchForm.className = 'menu-search';
searchForm.setAttribute('role', 'search');
searchForm.innerHTML = `<div class="search-box">
  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
  <input type="search" aria-label="Search this site" placeholder="Search" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search" />
  <button type="button" class="search-clear" aria-label="Clear search" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
</div><p class="sr" role="status"></p>`;
menu.append(links, results, searchForm);
const searchInput = searchForm.querySelector('input');
const searchClear = searchForm.querySelector('.search-clear');
const searchStatus = searchForm.querySelector('[role="status"]');
let searchList;

const plain = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g, '').split(/[^a-z0-9]+/).filter(Boolean);

function loadSearch() {
  searchList = searchList || new Promise((done, fail) => {
    const file = document.createElement('script');
    file.src = 'search.js?v=6';
    file.onload = () => done(window.rubySearch.map(item => ({ ...item, title: plain(item.t), rest: plain(`${item.p} ${item.x}`) })));
    file.onerror = () => { searchList = null; fail(); };
    document.head.append(file);
  });
  return searchList;
}

function showResults(content, status) {
  if (!links.hidden) results.style.height = `${links.offsetHeight}px`; // same size as the links it covers
  links.hidden = true;
  results.hidden = false;
  results.replaceChildren(...content);
  results.scrollTop = 0;
  searchStatus.textContent = status;
}

function note(text) {
  const p = document.createElement('p');
  p.textContent = text;
  return [p];
}

async function runSearch() {
  const typed = searchInput.value, wanted = plain(typed);
  searchClear.hidden = !typed;
  if (!wanted.length) {
    links.hidden = false;
    results.hidden = true;
    searchStatus.textContent = '';
    return;
  }
  let list;
  try { list = await loadSearch(); } catch { list = null; }
  if (searchInput.value !== typed) return; // they kept typing
  if (!list) { showResults(note('Search didn\'t load. Clear it to see the menu.'), 'Search didn\'t load'); return; }
  // Every word has to match the start of a word. Titles count most
  const score = item => wanted.reduce((sum, word) => {
    const points = item.title.includes(word) ? 5 : item.title.some(t => t.startsWith(word)) ? 4 : item.rest.some(t => t.startsWith(word)) ? 1 : 0;
    return sum && points ? sum + points : 0;
  }, 1);
  const found = list.map(item => [score(item), item]).filter(([points]) => points).sort((a, b) => b[0] - a[0]).slice(0, 8);
  showResults(found.length ? found.map(([, item]) => {
    const a = document.createElement('a');
    a.href = item.u;
    a.textContent = item.t;
    if (item.p) {
      const small = document.createElement('small');
      small.textContent = item.p;
      a.append(small);
    }
    a.addEventListener('click', e => {
      if (item.u === '#contact') {
        e.preventDefault();
        document.querySelector('[data-contact="Contact Ruby"]').click();
      }
      setMenu(false);
    });
    return a;
  }) : note('Nothing found. Try another word.'), found.length ? `${found.length} result${found.length > 1 ? 's' : ''}` : 'Nothing found');
}

function clearSearch() {
  if (!searchInput.value) return;
  searchInput.value = '';
  runSearch();
}

// Phones slide the whole page up to show a box that sits behind the keyboard. So on touch screens the search box
// moves to the top of the menu just before the keyboard opens, with the results under it, and nothing has to slide
const menuBar = document.querySelector('.menu-bar');
const view = window.visualViewport;

function fitSearch() {
  if (!menu.classList.contains('searching')) return;
  const keyboard = view && view.scale < 1.02 && innerHeight - view.height > 120; // only some browsers tell us its size
  menu.style.setProperty('--room', `${Math.max((keyboard ? view.height : innerHeight * 0.5) - menuBar.offsetHeight - 8, 170)}px`);
  // If the phone slid the page anyway, bring the bar and menu back into view
  menuBar.style.top = keyboard && view.offsetTop > 0 ? `${view.offsetTop}px` : '';
}

function searchUp(on) {
  menu.classList.toggle('searching', on);
  if (on) { menu.scrollTop = 0; fitSearch(); }
  else { menuBar.style.top = ''; searchInput.blur(); }
}

let tapAt = null;
searchInput.addEventListener('touchstart', e => { tapAt = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
searchInput.addEventListener('touchend', e => {
  const t = e.changedTouches[0];
  const tapped = tapAt && Math.hypot(t.clientX - tapAt[0], t.clientY - tapAt[1]) < 10;
  if (!tapped || menu.classList.contains('searching')) return;
  e.preventDefault(); // move the box first, then open the keyboard
  searchUp(true);
  searchInput.focus({ preventScroll: true });
});
if (view) ['resize', 'scroll'].forEach(type => view.addEventListener(type, fitSearch));
addEventListener('resize', fitSearch);

searchInput.addEventListener('focus', () => loadSearch().catch(() => {}));
searchInput.addEventListener('input', runSearch);
searchInput.addEventListener('keydown', e => {
  if (e.key === 'Escape' && searchInput.value) { e.stopPropagation(); e.preventDefault(); clearSearch(); } // Esc clears first, then closes
});
searchClear.addEventListener('click', () => { clearSearch(); searchInput.focus(); });
searchForm.addEventListener('submit', e => {
  e.preventDefault();
  const first = !results.hidden && results.querySelector('a');
  if (first) first.click();
});

// Lets phones show the pressed look on buttons
document.addEventListener('touchstart', () => {}, { passive: true });

// Drop-downs that push the page: slide open and closed. Picks up from wherever it is if tapped midway
function slide(el, open, done = () => {}) {
  if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
  const now = el.sliding ? { height: `${el.offsetHeight}px`, opacity: getComputedStyle(el).opacity } : null;
  if (el.sliding) el.sliding.cancel();
  const { paddingTop, paddingBottom, marginTop } = getComputedStyle(el);
  const shut = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', opacity: 0 };
  const full = { height: `${el.offsetHeight}px`, paddingTop, paddingBottom, marginTop, opacity: 1 };
  el.style.overflow = 'hidden';
  const move = el.sliding = el.animate(open ? [{ ...shut, ...now }, full] : [{ ...full, ...now }, shut],
    { duration: open ? 260 : 200, easing: open ? 'cubic-bezier(.2,.8,.2,1)' : 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
  move.onfinish = () => {
    done();
    el.style.overflow = '';
    el.sliding = null;
    move.cancel();
  };
}

// Bio on Home
const bio = document.querySelector('.bio-drop');
if (bio) {
  const inner = bio.querySelector('.bio-inner');
  bio.querySelector('summary').addEventListener('click', e => {
    e.preventDefault();
    const open = !bio.open || bio.classList.contains('is-closing');
    bio.classList.toggle('is-closing', !open);
    if (open) bio.open = true;
    slide(inner, open, () => {
      if (!open) bio.open = false;
      bio.classList.remove('is-closing');
    });
  });
}

// Copy buttons: "Copy" swaps to "Copied" and a check draws itself.
// If the browser blocks copying, the text is highlighted instead
document.querySelectorAll('[data-copy]').forEach(btn => {
  const before = document.createElement('span'), after = document.createElement('span'), word = document.createElement('span');
  const status = document.createElement('span'); // read out by screen readers
  let reset;
  before.append(...btn.childNodes);
  word.textContent = 'Copied';
  after.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="m4.5 12.5 5 5 10-11" /></svg>';
  after.prepend(word);
  btn.append(before, after);
  btn.classList.add('copy-swap');
  status.className = 'sr';
  status.setAttribute('role', 'status');
  btn.after(status);
  btn.addEventListener('click', async () => {
    const source = document.getElementById(btn.dataset.copy);
    let done = 'Copied';
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
    } catch {
      getSelection().selectAllChildren(source);
      done = 'Selected';
    }
    word.textContent = status.textContent = done;
    btn.classList.toggle('copied', done === 'Copied');
    btn.classList.add('is-done');
    clearTimeout(reset);
    reset = setTimeout(() => { btn.classList.remove('is-done', 'copied'); status.textContent = ''; }, 2500);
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


// Home: the whole logo shrinks up into the top bar on scroll, lotus and lettering together, so no gap opens under it.
// The page itself always scrolls normally
const heroLogo = document.querySelector('.hero-logo');

if (heroLogo) {
  const lotus = document.querySelector('.top-logo');
  const lettering = heroLogo.querySelector('img');
  let start, height, bottom, small, rest, travel, queued = false;

  // On phones and tablets the logo scrolls and sticks by itself, and only its size is set here, so it can't jitter.
  // iPads can call themselves Macs, but a Mac has no touch screen
  const touch = matchMedia('(pointer: coarse)').matches || (/Mac|iP/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  if (touch) {
    document.documentElement.classList.add('touch');
    document.querySelector('header').before(lotus);
  }

  const place = () => {
    queued = false;
    const y = Math.max(scrollY, 0), p = Math.min(y / travel, 1);
    const still = calm.matches && !touch; // less motion: no shrinking, the small logo simply takes over in the bar
    const top = touch ? Math.max(start - y, rest) : still && p < 1 ? start - y : start + (rest - start) * p;
    // The logo fills the room between its top and the bottom of the lettering, which moves with the page
    let scale = Math.min(Math.max((bottom - y - top) / (bottom - start), small), 1);
    if (still) scale = p < 1 ? 1 : small;
    if (touch) lotus.firstElementChild.style.transform = `scale(${scale})`;
    else lotus.style.transform = `translateY(${top}px) scale(${scale})`;
    lettering.style.transform = still ? '' : `scale(${scale})`;
    lettering.style.opacity = Math.min(Math.max((1 - p) / 0.4, 0), 1);
  };

  // Switched on a little after the logo arrives, so it is already off again on the way back up
  const dock = () => {
    document.body.classList.toggle('landed', scrollY >= travel);
    document.body.classList.toggle('docked', scrollY >= travel + 40);
  };

  const topOf = el => el ? el.offsetTop + topOf(el.offsetParent) : 0; // ignores the fade-in movement

  const measure = () => {
    const bar = document.querySelector('.menu-bar').offsetHeight;
    height = lotus.firstElementChild.offsetHeight;
    small = (bar > 60 ? 74 : 64) / lotus.offsetWidth;
    rest = (bar - height * small) / 2;
    start = topOf(heroLogo);
    bottom = start + heroLogo.offsetHeight;
    travel = bottom - rest - (bottom - start) * small;
    const home = document.body.style;
    home.setProperty('--start', `${start}px`);
    home.setProperty('--rest', `${rest}px`);
    home.setProperty('--small', small);
    home.setProperty('--travel', `${travel}px`);
    if (touch || !cssScroll) place();
    dock();
  };

  addEventListener('scroll', () => {
    if (!queued && (touch || !cssScroll)) { queued = true; requestAnimationFrame(place); }
    dock();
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

// The site's one special effect: the first time a class is opened, rose petals drift up around its Book button.
// Skipped for less motion, data saver, slow connections and slow devices
let petalsShown = false;

function petals(book) {
  const net = navigator.connection || {}, load = performance.getEntriesByType('navigation')[0];
  if (petalsShown || !book || !book.animate || calm.matches || net.saveData || /2g|3g/.test(net.effectiveType || '') || navigator.deviceMemory <= 2) return;
  if (load && load.loadEventStart > 3000) return;
  petalsShown = true;
  const layer = document.createElement('div'), colors = ['#dfa793', '#f3e0d6', '#c9796b', '#e8bfae'], count = 14;
  layer.className = 'petals';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `left:${book.offsetLeft + book.offsetWidth / 2}px;top:${book.offsetTop + book.offsetHeight / 2}px`;
  book.parentElement.append(layer); // moves with the page, and goes away if the class is closed
  const spread = Math.min(110, innerWidth * 0.22);
  Promise.allSettled(Array.from({ length: count }, (_, i) => {
    const petal = document.createElement('i');
    const side = (i + Math.random()) / count * 2 - 1; // spread evenly, left to right
    const x = side * spread, up = 60 + Math.random() * 70, turn = side * 200 + Math.random() * 80 - 40;
    const size = 9 + Math.random() * 7;
    petal.style.cssText = `left:${side * book.offsetWidth * 0.4}px;width:${size}px;height:${size * 1.3}px;background:${colors[i % 4]}`;
    layer.append(petal);
    return petal.animate([
      { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 0 },
      { opacity: 0.95, offset: 0.15 },
      { transform: `translate(${x * 0.7}px, ${-up}px) rotate(${turn * 0.6}deg)`, opacity: 0.95, offset: 0.5, easing: 'ease-in-out' },
      { transform: `translate(${x}px, ${20 - up * 0.3}px) rotate(${turn}deg)`, opacity: 0 }
    ], { duration: 1700 + Math.random() * 500, delay: 200, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' }).finished;
  })).then(() => layer.remove());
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
    petals(box.querySelector('.book-btn'));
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

  // There is always at least one class showing. Unticking the last box in a group ticks the others in it,
  // and if the two groups have no class in common, the one not just touched adds the choices that do
  function keepOne(changed) {
    ['heat', 'place'].forEach(group => {
      const set = boxes.filter(b => b.name === group);
      if (!set.some(b => b.checked)) set.forEach(b => { b.checked = b !== changed; });
    });
    const on = (group, value) => boxes.some(b => b.name === group && b.value === value && b.checked);
    if (classes.some(c => on('heat', c.dataset.heat) && on('place', c.dataset.place))) return;
    const other = changed && changed.name === 'heat' ? 'place' : 'heat', kept = other === 'heat' ? 'place' : 'heat';
    classes.filter(c => on(kept, c.dataset[kept])).forEach(c => {
      boxes.find(b => b.name === other && b.value === c.dataset[other]).checked = true;
    });
  }

  function applyFilters(e) {
    keepOne(e && e.target);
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
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', open);
    if (open) panel.hidden = false;
    slide(panel, open, () => { panel.hidden = !open; });
  });
  boxes.forEach(b => b.addEventListener('change', applyFilters));
  clear.addEventListener('click', () => { boxes.forEach(b => { b.checked = true; }); applyFilters(); toggle.focus(); });
  applyFilters(); // some browsers remember ticks after a refresh
}
