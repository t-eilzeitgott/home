(() => {
  const d = document.documentElement;
  const root = d.dataset.root || './';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let watchShots = () => {};
  const elapsed = () => {
    try {
      const a = document.getElementById('intro').getAnimations({ subtree: true }).find((x) => x.startTime != null);
      return a ? Math.max(0, document.timeline.currentTime - a.startTime) : 0;
    } catch (e) { return 0; }
  };
  const mac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || '') || /Macintosh/.test(navigator.userAgent);

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function setTheme(theme) {
    d.dataset.theme = theme;
    store.set('talfahrt.theme', theme);
    if (themeMeta) themeMeta.content = theme === 'light' ? '#ffffff' : '#000000';
    window.dispatchEvent(new Event('themechange'));
  }
  const toggleTheme = () => setTheme(d.dataset.theme === 'light' ? 'dark' : 'light');
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', toggleTheme));

  document.querySelectorAll('[data-lang]').forEach((a) => a.addEventListener('click', () => store.set('talfahrt.lang', a.dataset.lang)));

  if (!mac) {
    document.querySelectorAll('.kbtn kbd:first-child').forEach((k) => { k.textContent = 'Ctrl'; });
    document.querySelectorAll('.pal__foot').forEach((f) => { f.textContent = f.textContent.replace('⌘K', 'Ctrl K'); });
  }

  const top = document.getElementById('top');
  const heroMark = document.getElementById('heroMark');
  if (top && heroMark && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      top.classList.toggle('top--solid', !e.isIntersecting);
    }, { rootMargin: `-${top.offsetHeight}px 0px 0px 0px`, threshold: 0 }).observe(heroMark);
  }

  async function copy(text, button) {
    try {
      await navigator.clipboard.writeText(text);
      if (button) {
        const label = button.textContent;
        button.textContent = button.dataset.copied;
        button.disabled = true;
        setTimeout(() => { button.textContent = label; button.disabled = false; }, 1400);
      }
    } catch (e) {
      location.href = `mailto:${text}`;
    }
  }
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy, b)));

  function scrollTo(target) {
    const behavior = reduced ? 'auto' : 'smooth';
    if (target === '#top') {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    const el = document.querySelector(target);
    if (el) el.scrollIntoView({ behavior, block: 'start' });
    else location.href = root + target;
  }

  const form = document.getElementById('contactForm');
  if (form) {
    const done = document.getElementById('contactDone');
    const status = form.querySelector('.form__status');
    const submit = form.querySelector('[type="submit"]');
    const errors = JSON.parse(form.dataset.errors);
    const hints = JSON.parse(form.dataset.hints);
    const field = (name) => form.elements[name];
    const topic = () => field('topic').value;
    const business = () => /^(coop|project)$/.test(topic());
    const rest = document.getElementById('contactRest');
    const reason = (name) => errors[name === 'message' && business() ? 'brief' : name];
    const label = submit.textContent;
    let since = 0;
    const touch = () => { if (!since) since = performance.now(); };

    function say(name, text) {
      const out = document.getElementById(`err-${name}`);
      out.textContent = text || '';
      out.hidden = !text;
      if (text) field(name).setAttribute('aria-invalid', 'true');
      else field(name).removeAttribute('aria-invalid');
    }
    function check(name) {
      const v = field(name).value.trim();
      if (name === 'message') return v.replace(/\s+/g, ' ').length >= (business() ? 60 : 20);
      if (name === 'app') return topic() !== 'feedback' || !!v;
      if (name === 'who') return !business() || !!v;
      if (!v) return topic() === 'feedback';
      return /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]{2,}$/.test(v);
    }
    const names = ['app', 'who', 'message', 'email'];
    function adapt() {
      const now = topic();
      rest.hidden = !now;
      form.querySelectorAll('[data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(now); });
      field('message').placeholder = hints[now] || '';
      names.forEach((n) => say(n, ''));
      status.hidden = true;
    }
    form.addEventListener('focusin', touch);
    form.addEventListener('change', (e) => { touch(); if (e.target.name === 'topic') adapt(); });
    form.addEventListener('input', (e) => {
      touch();
      if (e.target.getAttribute('aria-invalid') && check(e.target.name)) say(e.target.name, '');
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submit.disabled || !topic()) return;
      status.hidden = true;
      const bad = names.filter((n) => { const ok = check(n); say(n, ok ? '' : reason(n)); return !ok; });
      if (bad.length) { field(bad[0]).focus(); return; }
      const now = topic();
      submit.disabled = true;
      submit.textContent = form.dataset.sending;
      await new Promise((r) => setTimeout(r, Math.max(0, 2600 - (performance.now() - since))));
      const body = {
        topic: now,
        message: field('message').value,
        email: field('email').value.trim(),
        app: now === 'feedback' ? field('app').value : '',
        who: business() ? field('who').value : '',
        link: business() ? field('link').value : '',
        website: field('website').value,
        ms: Math.round(performance.now() - since),
        lang: d.lang
      };
      let why = 'fail';
      try {
        const r = await fetch(form.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const out = await r.json();
        why = out.ok ? '' : out.why;
      } catch (err) {}
      submit.disabled = false;
      submit.textContent = label;
      if (!why) {
        form.reset();
        since = 0;
        adapt();
        form.hidden = true;
        done.hidden = false;
        done.focus();
      } else if (why === 'words') {
        say('message', errors.words);
        field('message').focus();
      } else if (names.includes(why)) {
        say(why, reason(why));
        field(why).focus();
      } else {
        status.textContent = errors[why] || errors.fail;
        status.hidden = false;
      }
    });
    done.querySelector('button').addEventListener('click', () => {
      done.hidden = true;
      form.hidden = false;
      form.querySelector('[name="topic"]').focus();
    });
    adapt();
  }

  const pal = document.getElementById('palette');
  if (pal && typeof pal.showModal === 'function') {
    const input = pal.querySelector('.pal__input');
    const items = Array.from(pal.querySelectorAll('.pal__item'));
    const groups = Array.from(pal.querySelectorAll('.pal__group'));
    const empty = pal.querySelector('.pal__empty');
    let sel = -1;
    const visible = () => items.filter((i) => !i.hidden);

    function select(n) {
      const v = visible();
      items.forEach((i) => i.setAttribute('aria-selected', 'false'));
      sel = n;
      if (n >= 0 && v[n]) {
        v[n].setAttribute('aria-selected', 'true');
        v[n].scrollIntoView({ block: 'nearest' });
        input.setAttribute('aria-activedescendant', v[n].id);
      } else {
        input.removeAttribute('aria-activedescendant');
      }
    }

    function filter(q) {
      const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      items.forEach((i) => { i.hidden = !words.every((w) => i.dataset.keys.includes(w)); });
      groups.forEach((g) => {
        let n = g.nextElementSibling;
        let any = false;
        while (n && !n.classList.contains('pal__group')) {
          if (!n.hidden) any = true;
          n = n.nextElementSibling;
        }
        g.hidden = !any;
      });
      const v = visible();
      empty.hidden = v.length > 0;
      select(v.length ? 0 : -1);
    }

    function open() {
      if (pal.open) return;
      input.value = '';
      filter('');
      pal.showModal();
      input.focus();
    }

    function close() {
      if (pal.open) pal.close();
    }

    function run(item) {
      const action = item.dataset.action;
      const target = item.dataset.target || '';
      close();
      if (action === 'goto') scrollTo(target);
      else if (action === 'open' || action === 'mail') location.href = target;
      else if (action === 'ext') window.open(target, '_blank', 'noopener');
      else if (action === 'lang') {
        store.set('talfahrt.lang', /en\/?$/.test(target) ? 'en' : 'de');
        location.href = target;
      } else if (action === 'theme') toggleTheme();
      else if (action === 'copy') copy(target, null);
    }

    items.forEach((i, n) => {
      i.id = `pal-${n}`;
      i.addEventListener('click', () => run(i));
      i.addEventListener('pointermove', () => {
        const k = visible().indexOf(i);
        if (k !== sel) select(k);
      });
    });
    input.addEventListener('input', () => filter(input.value));
    input.addEventListener('keydown', (e) => {
      const v = visible();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (v.length) select((sel + 1) % v.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (v.length) select((sel - 1 + v.length) % v.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (sel >= 0 && v[sel]) run(v[sel]);
      }
    });
    pal.addEventListener('click', (e) => { if (e.target === pal) close(); });
    document.querySelectorAll('[data-palette]').forEach((b) => b.addEventListener('click', open));
    const typing = (e) => {
      const t = e.target;
      return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    };
    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (pal.open) close(); else open();
      } else if (e.key === '/' && !pal.open && !typing(e)) {
        e.preventDefault();
        open();
      }
    });
  }

  const canvas = document.getElementById('field');
  let fieldStarted = false;
  function startField() {
    if (fieldStarted || !canvas || !d.dataset.field) return;
    fieldStarted = true;
    import(new URL(d.dataset.field, document.baseURI).href).then((m) => m.start(canvas, { reduced })).catch(() => {});
  }

  const apps = document.querySelector('.apps');
  if (apps) {
    const rail = apps.querySelector('.apps__rail');
    const slides = Array.from(rail.children);
    const aura = Array.from(apps.querySelectorAll('.apps__aura i'));
    const dots = Array.from(apps.querySelectorAll('.apps__dots button'));
    const pill = apps.querySelector('.apps__dots b');
    const track = dots.length * 17 - 10;
    const arrows = Array.from(apps.querySelectorAll('.apps__arrow'));
    const limit = (v, a, b) => Math.max(a, Math.min(b, v));
    const linked = !reduced && !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'));
    let width = 0;
    let current = -1;
    let pending = false;
    let idle = 0;
    const settle = () => {
      idle = 0;
      slides.forEach((s, i) => { s.inert = i !== current; });
    };
    const mark = (k) => {
      if (k === current) return;
      current = k;
      slides.forEach((s, i) => s.classList.toggle('is-on', i === k));
      dots.forEach((b, i) => b.setAttribute('aria-current', String(i === k)));
      arrows.forEach((b) => { b.disabled = (Number(b.dataset.dir) < 0 && k === 0) || (Number(b.dataset.dir) > 0 && k === slides.length - 1); });
    };
    const paint = (x) => {
      const f = x - Math.floor(x);
      if (!linked) {
        slides.forEach((s, i) => {
          const p = limit(i - x, -1.6, 1.6);
          s.style.setProperty('--p', p.toFixed(4));
          s.style.setProperty('--a', Math.abs(p).toFixed(4));
        });
      }
      aura.forEach((l, i) => { l.style.opacity = Math.max(0, 1 - Math.abs(i - x)).toFixed(3); });
      if (pill) {
        const c = x * 17 + 3.5;
        const half = 3.5 * (1 + 1.2 * Math.sin(f * Math.PI));
        pill.style.clipPath = `inset(0 ${(track - c - half).toFixed(2)}px 0 ${(c - half).toFixed(2)}px round 3.5px)`;
      }
      mark(Math.round(x));
    };
    const onScroll = () => {
      pending = false;
      if (width) paint(limit(rail.scrollLeft / width, 0, slides.length - 1));
    };
    const measure = () => {
      const w = rail.clientWidth;
      if (!w || w === width) return;
      width = w;
      rail.scrollLeft = Math.max(0, current) * w;
      onScroll();
    };
    const go = (i) => rail.scrollTo({ left: limit(i, 0, slides.length - 1) * width, behavior: reduced ? 'auto' : 'smooth' });
    rail.addEventListener('scroll', () => {
      if (!pending) {
        pending = true;
        requestAnimationFrame(onScroll);
      }
      clearTimeout(idle);
      idle = setTimeout(settle, 160);
    }, { passive: true });
    dots.forEach((b, i) => b.addEventListener('click', () => go(i)));
    arrows.forEach((b) => b.addEventListener('click', () => go(current + Number(b.dataset.dir))));
    rail.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        go(current + (e.key === 'ArrowRight' ? 1 : -1));
      }
    });
    paint(0);
    settle();
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(rail);
    else window.addEventListener('resize', measure);
    measure();
    const shots = Array.from(apps.querySelectorAll('img[data-src]'));
    const show = (list) => list.forEach((i) => {
      if (!i.dataset.src) return;
      i.src = i.dataset.src;
      i.removeAttribute('data-src');
      if (i.decode) i.decode().catch(() => {});
    });
    const first = shots.filter((i) => i.closest('.app') === slides[0]);
    const rest = shots.filter((i) => !first.includes(i));
    let shotsStarted = false;
    watchShots = () => {
      if (shotsStarted) return;
      shotsStarted = true;
      const go = () => {
        if (!('IntersectionObserver' in window)) return show(shots);
        const near = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting) return;
          near.disconnect();
          show(first);
          Promise.all(first.map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))).then(() => show(rest));
        }, { rootMargin: '400px 0px' });
        near.observe(apps);
      };
      if (document.readyState === 'complete') go();
      else window.addEventListener('load', go, { once: true });
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        apps.classList.toggle('is-off', !e.isIntersecting);
      }).observe(apps);
    }
  }

  const arch = document.getElementById('architectures');
  if (arch && d.dataset.scenes) {
    const stages = arch.querySelectorAll('.stage');
    stages.forEach((s) => s.classList.add('is-pending'));
    const fail = () => stages.forEach((s) => s.classList.remove('is-pending'));
    const loadScenes = () => import(new URL(d.dataset.scenes, document.baseURI).href).then((m) => m.start(arch, d.lang)).catch(fail);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          loadScenes();
        }
      }, { rootMargin: '600px 0px' });
      io.observe(arch);
    } else {
      loadScenes();
    }
  }

  const intro = document.getElementById('intro');
  const introMark = document.getElementById('introMark');
  function finish() {
    d.classList.add('landed');
    if (intro) intro.classList.add('intro--done');
    startField();
    watchShots();
  }

  if (intro && introMark && !d.classList.contains('no-intro')) {
    try { sessionStorage.setItem('talfahrt.intro', '1'); } catch (e) {}
    setTimeout(() => {
      const a = introMark.getBoundingClientRect();
      const b = heroMark ? heroMark.getBoundingClientRect() : null;
      if (!b || a.width < 4 || b.width < 4) {
        finish();
        return;
      }
      intro.classList.add('intro--fly');
      introMark.style.transform = `translate(${(b.left - a.left).toFixed(1)}px, ${(b.top - a.top).toFixed(1)}px)`;
      let done = false;
      const land = () => { if (!done) { done = true; finish(); } };
      introMark.addEventListener('transitionend', (e) => { if (e.propertyName === 'transform') land(); });
      setTimeout(land, 900);
    }, Math.max(0, 1620 - elapsed()));
  } else {
    d.classList.add('no-intro');
    finish();
  }
})();
