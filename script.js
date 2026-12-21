// BizCapto website. The Thai page (th/index.html) is built from index.html + th.js with _tools/build_th.py.

// EN / Thai are links to two pages. Remember the choice: next time the English page sends the visitor to the Thai one (see <head>).
document.querySelectorAll('.lang [data-lang]').forEach((link) => {
  link.addEventListener('click', () => {
    try { localStorage.setItem('bizcapto-lang', link.dataset.lang); } catch { /* storage is switched off */ }
  });
});

// The airplane-mode switch. Without this file it is a still picture, already switched on.
(() => {
  const airplane = document.querySelector('#airplane');
  airplane.setAttribute('aria-checked', 'false');
  airplane.disabled = false;
  airplane.addEventListener('click', () => {
    airplane.classList.add('moves');
    airplane.setAttribute('aria-checked', airplane.getAttribute('aria-checked') === 'false');
  });
})();

// Hero: scrolling moves the printed details off the card and into the phone, then saves the contact.
// Without this file, with reduced motion or on a very low window, the page shows the still picture:
// a printed card and a filled phone.
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce), (max-height: 500px)');
  const find = (selector) => document.querySelector(selector);
  const [track, scene, card, phone, save] = ['.track', '.scene', '.card', '.phone', '.save'].map(find);
  const inks = [...card.querySelectorAll('.fly')];
  const lights = [...phone.querySelectorAll('.fly')];

  // A word moves sideways and changes line at different moments of its flight, so words never cross
  const STRAIGHT = { across: [0, 1], down: [0, 1] };
  const ROUND_LOGO = { across: [0, .75], down: [.45, 1] };
  const LINE_FIRST = { across: [.15, 1], down: [0, .7] };

  // Timelines, as parts of the whole scroll distance. lift = take-off of:
  // first name, last name, job title, company, phone, email.
  const WIDE = { // the phone rises beside the words; phone and email leave first, so nothing flies over them
    rise: [.04, .42], lift: [.16, .16, .42, .49, .28, .35], flight: .34, near: [.35, .65], paths: [ROUND_LOGO, ROUND_LOGO, STRAIGHT, LINE_FIRST, LINE_FIRST, LINE_FIRST],
  };
  const UPRIGHT = { // the phone waits below the words; they drop into it, lowest field first, then it rises to save
    rise: [.72, .84], lift: [.5, .5, .4, .3, .2, .1], flight: .2, near: [.5, .85], paths: Array(6).fill(STRAIGHT),
  };
  const AIM = [[0, .15], [.93, 1]];
  const PRESS = [.835, .89, .93];
  const REPRINT = [.84, 1];

  const clamp = (n) => Math.min(1, Math.max(0, n));
  const part = (p, [from, to]) => clamp((p - from) / (to - from));
  const ease = (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const mix = (a, b, t) => a + (b - a) * t;

  let flights, plan, drop, end;
  let shown = 0;
  let frame = 0;
  let before = 0;

  function measure() {
    phone.style.transform = '';
    [...inks, ...lights].forEach((el) => { el.style.transform = ''; });
    const base = scene.getBoundingClientRect();
    const spot = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - base.left, y: r.top - base.top, size: parseFloat(getComputedStyle(el).fontSize) };
    };
    flights = inks.map((ink, i) => ({ ink, light: lights[i], from: spot(ink), to: spot(lights[i]), field: lights[i].closest('.field') }));
    plan = card.offsetWidth > card.offsetHeight ? WIDE : UPRIGHT;

    // The phone waits with its top edge in view, but never over the printed details
    const trackTop = track.getBoundingClientRect().top + scrollY;
    const [highest, lowest] = (plan === WIDE ? [.26, .4] : [.48, .48]).map((n) => card.offsetTop + card.offsetHeight * n);
    drop = Math.max(highest, Math.min(lowest, innerHeight - trackTop - 130)) - phone.offsetTop;
    // Upright, the lowest field to fill must be on screen while the words drop in
    const pinned = parseFloat(getComputedStyle(scene).top);
    if (plan === UPRIGHT) drop = Math.min(drop, innerHeight - pinned - (flights[5].field.getBoundingClientRect().bottom - base.top) - 12);
    end = trackTop + track.offsetHeight - scene.offsetHeight - pinned;
  }

  function draw(p) {
    const phoneY = (1 - ease(part(p, plan.rise))) * drop;
    phone.style.transform = `translateY(${phoneY}px)`;
    card.style.setProperty('--aim', ease(part(p, AIM[0])) - ease(part(p, AIM[1])));
    card.style.setProperty('--reprint', part(p, REPRINT));
    save.style.setProperty('--press', part(p, [PRESS[0], PRESS[1]]) - part(p, [PRESS[1], PRESS[2]]));
    save.style.setProperty('--saved', part(p, [PRESS[1], PRESS[2]]));

    flights.forEach(({ ink, light, from, to, field }, i) => {
      const time = part(p, [plan.lift[i], plan.lift[i] + plan.flight]);
      const path = plan.paths[i];
      const across = ease(part(time, path.across));
      const down = ease(part(time, path.down));
      const x = mix(from.x, to.x, across);
      const y = mix(from.y, to.y + phoneY, down);
      const size = from.size * (to.size / from.size) ** across;
      ink.style.transform = `translate(${x - from.x}px, ${y - from.y}px) scale(${size / from.size})`;
      light.style.transform = `translate(${x - to.x}px, ${y - to.y - phoneY}px) scale(${size / to.size})`;
      const near = part(ease(time), plan.near);
      field.style.setProperty('--in', near);
    });
  }

  // A short catch-up smooths the steps of a mouse wheel; at rest the picture depends on scroll position only
  function follow(now) {
    const goal = clamp(scrollY / end);
    const step = 1 - Math.exp((before - now) / 60);
    shown = Math.abs(goal - shown) < .0005 ? goal : mix(shown, goal, step);
    before = now;
    draw(shown);
    frame = shown === goal ? 0 : requestAnimationFrame(follow);
  }
  function wake() {
    if (!plan || still.matches || frame) return; // no plan yet: the fonts are still loading, setup() starts the scene
    before = performance.now();
    frame = requestAnimationFrame(follow);
  }

  function setup() {
    root.classList.toggle('live', !still.matches);
    measure();
    if (still.matches) {
      [phone, card, save, ...flights.map(({ field }) => field)].forEach((el) => el.removeAttribute('style'));
    } else {
      draw(shown);
      wake();
    }
  }

  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', setup);
  still.addEventListener('change', setup);
  document.fonts.ready.then(setup);
})();
