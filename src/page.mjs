import { SCENES, defs } from './scenes.mjs';
import { appHref, appsCarousel, screenshot } from './svg/apps.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonForHtml = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const GLYPHS = {
  hash: '<path d="M5 9h14M5 15h14M10 3 8 21M16 3l-2 18"/>',
  up: '<path d="M12 19V5m-7 7 7-7 7 7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  theme: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" stroke="none"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.1" cy="6.9" r=".9" fill="currentColor" stroke="none"/>',
  tiktok: '<path d="M13.5 3.5v11.25a3.75 3.75 0 1 1-3.75-3.75"/><path d="M13.5 3.5c.3 2.6 2.3 4.6 5 4.8"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10.25 9.25 4.5 2.75-4.5 2.75z" fill="currentColor"/>'
};

const svgGlyph = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name]}</svg>`;

const glyph = (name) => `<span class="pal__glyph" aria-hidden="true">${svgGlyph(name)}</span>`;

const socials = (site) => site.links.filter((l) => l.url && l.social && GLYPHS[l.id]);

function icon(ctx, project, size) {
  if (project.icon.endsWith('.svg')) return ctx.icons[project.id];
  const base = project.icon.replace(/\.webp$/, '');
  return `<img src="${ctx.root}${base}.webp" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`;
}

function boot(ctx) {
  return `(function(){var d=document.documentElement;try{var s=localStorage,m=document.querySelector('meta[name="theme-color"]');if(s.getItem("talfahrt.theme")==="light"){d.dataset.theme="light";if(m)m.content="#ffffff"}if(d.dataset.page==="home"&&!/\\/en\\/?$/.test(location.pathname)){var l=s.getItem("talfahrt.lang");if(l==="en"||(!l&&!/^de/i.test(navigator.language||"")))location.replace(d.dataset.root+"en/")}if(location.hash||sessionStorage.getItem("talfahrt.intro")||matchMedia("(prefers-reduced-motion: reduce)").matches)d.classList.add("no-intro")}catch(e){d.classList.add("no-intro")}})();`;
}

function structuredData(ctx, page) {
  const { site, t } = ctx;
  const origin = site.origin;
  const org = `${origin}/#org`;
  const website = `${origin}/#website`;
  const sameAs = site.links.filter((l) => l.url).map((l) => l.url);
  const graph = [
    {
      '@type': 'WebSite',
      '@id': website,
      url: `${origin}/`,
      name: site.brand,
      alternateName: site.alternateName,
      inLanguage: ['de', 'en'],
      publisher: { '@id': org }
    },
    {
      '@type': 'WebPage',
      '@id': page.url,
      url: page.url,
      name: page.title,
      description: page.description,
      inLanguage: t.lang,
      isPartOf: { '@id': website },
      about: { '@id': org }
    },
    {
      '@type': 'Organization',
      '@id': org,
      name: site.brand,
      alternateName: site.alternateName,
      url: `${origin}/`,
      logo: `${origin}/icons/icon-512.png`,
      description: t.profile.intro,
      email: site.email,
      knowsAbout: site.skills,
      knowsLanguage: ['de', 'en'],
      address: {
        '@type': 'PostalAddress',
        addressLocality: site.location.locality,
        addressRegion: site.location.region,
        addressCountry: site.location.country
      },
      ...(sameAs.length ? { sameAs } : {})
    },
    ...site.projects.map((p) => ({
      '@type': 'SoftwareApplication',
      name: p.name,
      url: p.url,
      applicationCategory: p.category,
      operatingSystem: p.os,
      inLanguage: p.languages,
      description: t.projects.items[p.id].description,
      screenshot: screenshot(origin, p.id),
      author: { '@id': org },
      publisher: { '@id': org }
    }))
  ];
  return { '@context': 'https://schema.org', '@graph': graph };
}

function head(ctx, page) {
  const { site, t, root } = ctx;
  const origin = site.origin;
  const hreflang = page.alternates
    ? `<link rel="alternate" hreflang="de" href="${origin}/">
<link rel="alternate" hreflang="en" href="${origin}/en/">
<link rel="alternate" hreflang="x-default" href="${origin}/">`
    : '';
  const verify = [['google-site-verification', site.verification?.google], ['msvalidate.01', site.verification?.bing]]
    .filter(([, v]) => v).map(([n, v]) => `<meta name="${n}" content="${esc(v)}">`).join('\n');
  const me = site.links.filter((l) => l.url).map((l) => `<link rel="me" href="${esc(l.url)}">`).join('\n');
  return `<!doctype html>
<html lang="${page.lang}" data-theme="dark" data-page="${page.kind}" data-root="${root}" data-field="${root}${ctx.scripts.field}" data-scenes="${root}${ctx.scripts.scenes}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<meta name="author" content="${esc(site.brand)}">
<meta name="robots" content="${page.index ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, follow'}">
<meta name="theme-color" content="#000000">
<meta name="color-scheme" content="dark light">
<link rel="canonical" href="${page.url}">
${verify}
${hreflang}
${me}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.brand)}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${page.url}">
<meta property="og:image" content="${origin}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(site.brand)}">
<meta property="og:locale" content="${page.lang === 'de' ? 'de_DE' : 'en_US'}">
<meta property="og:locale:alternate" content="${page.lang === 'de' ? 'en_US' : 'de_DE'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(page.title)}">
<meta name="twitter:description" content="${esc(page.description)}">
<meta name="twitter:image" content="${origin}/og.png">
<link rel="icon" href="${root}icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${root}icons/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${root}icons/apple-touch-icon.png">
<link rel="manifest" href="${root}manifest.webmanifest">
<link rel="preload" href="${root}fonts/jbmono.woff" as="font" type="font/woff" crossorigin>
<script>${boot(ctx)}</script>
<style>@font-face{font-family:"JetBrains Mono";src:url(${root}fonts/jbmono.woff) format("woff");font-weight:100 800;font-style:normal;font-display:swap}${ctx.css}</style>
<script type="application/ld+json">${jsonForHtml(structuredData(ctx, page))}</script>
</head>`;
}

function header(ctx, solid) {
  const { t, root } = ctx;
  const base = ctx.kind === 'home' ? '' : root;
  const other = t.otherLang.toUpperCase();
  const otherHref = `${root}${t.otherPath}`;
  return `<header class="top${solid ? ' top--solid' : ''}" id="top">
<div class="wrap">
<a class="top__mark wordmark" href="${root}" aria-label="talfahrt">tal<i>\\</i>fahrt<i>_</i></a>
<nav class="top__nav" aria-label="${esc(t.nav.menu)}">
<a href="${base}#projects">${esc(t.nav.projects)}</a>
<a href="${base}#architectures">${esc(t.nav.architectures)}</a>
<a href="${base}#services">${esc(t.nav.services)}</a>
<a href="${base}#profile">${esc(t.nav.profile)}</a>
<a href="${base}#contact">${esc(t.nav.contact)}</a>
</nav>
<div class="top__tools">
<button class="kbtn" type="button" data-palette aria-label="${esc(t.nav.palette)}"><kbd>⌘</kbd><kbd>K</kbd><span class="kbtn__label">${esc(t.nav.menu)}</span></button>
<a class="lang" href="${otherHref}" hreflang="${t.otherLang}" lang="${t.otherLang}" data-lang="${t.otherLang}" aria-label="${esc(t.otherLabel)}">${other}</a>
</div>
</div>
</header>`;
}

const TYPE = { start: 300, step: 70, pause: 220 };

function intro() {
  const chars = (text, from) => text.split('').map((c, n) => `<b style="--t:${from + (n + 1) * TYPE.step}ms">${c}</b>`).join('');
  const second = TYPE.start + 4 * TYPE.step + TYPE.pause;
  return `<div class="intro" id="intro" aria-hidden="true" style="--t1:${TYPE.start}ms;--t2:${second}ms;--t3:${second + 5 * TYPE.step}ms">
<div class="intro__bg"></div>
<div class="intro__mark wordmark mark" id="introMark"><span class="mark__l1">${chars('tal', TYPE.start)}<b class="mark__acc" style="--t:${TYPE.start + 4 * TYPE.step}ms">\\</b><i class="intro__cur1">_</i></span><span class="mark__l2">${chars('fahrt', second)}<i class="intro__cur2">_</i></span></div>
</div>`;
}

function hero(ctx) {
  const { site, t } = ctx;
  const featured = site.projects.find((p) => p.id === site.featured);
  return `<section class="hero" id="hero">
<canvas class="hero__field" id="field" aria-hidden="true"></canvas>
<div class="wrap hero__inner">
<p class="hero__mark wordmark mark" id="heroMark" aria-label="talfahrt"><span class="mark__l1" aria-hidden="true">tal<i>\\</i></span><span class="mark__l2" aria-hidden="true">fahrt<i class="mark__cur">_</i></span></p>
<div class="hero__body">
<h1 class="hero__claim"><span class="vh">${esc(site.brand)}: </span>${esc(t.hero.claim)}</h1>
<div class="hero__cta">
<a class="btn btn--app app--${featured.id}" href="${appHref(t, featured)}" hreflang="${t.lang}">${esc(t.hero.featured)}</a>
<a class="btn btn--primary" href="#projects">${esc(t.hero.primary)}</a>
<a class="btn" href="#contact">${esc(t.hero.secondary)}</a>
</div>
</div>
</div>
</section>`;
}

function projects(ctx) {
  const { site, t } = ctx;
  const icons = {};
  for (const p of site.projects) {
    icons[p.id] = p.icon.endsWith('.svg') ? ctx.icons[p.id] : `<img src="${ctx.root}${p.icon}" width="384" height="384" alt="" loading="lazy" decoding="async" draggable="false">`;
  }
  return `<section class="section" id="projects" aria-labelledby="projects-title">
<div class="wrap">
<div class="section__head">
<h2 class="section__title" id="projects-title">${esc(t.projects.title)}</h2>
<p class="section__intro">${esc(t.projects.intro)}</p>
</div>
</div>
${appsCarousel(ctx, icons)}
</section>`;
}

function architectures(ctx) {
  const { t } = ctx;
  const rows = t.architectures.items.map((a) => `<div class="arch__row" id="arch-${a.id}">
<div class="arch__text">
<h3>${esc(a.title)}</h3>
<p>${esc(a.text)}</p>
</div>
${SCENES[a.id](a.labels)}
</div>`).join('\n');
  return `<section class="section" id="architectures" aria-labelledby="architectures-title">
${defs()}
<div class="wrap">
<div class="section__head">
<h2 class="section__title" id="architectures-title">${esc(t.architectures.title)}</h2>
<p class="section__intro">${esc(t.architectures.intro)}</p>
</div>
<div class="arch">
${rows}
</div>
</div>
</section>`;
}

function services(ctx) {
  const { t } = ctx;
  const items = t.services.items.map((s) => `<div>
<h3>${esc(s.title)}</h3>
<p>${esc(s.text)}</p>
</div>`).join('\n');
  return `<section class="section" id="services" aria-labelledby="services-title">
<div class="wrap">
<div class="section__head">
<h2 class="section__title" id="services-title">${esc(t.services.title)}</h2>
<p class="section__intro">${esc(t.services.intro)}</p>
</div>
<div class="svc">
${items}
</div>
</div>
</section>`;
}

function profile(ctx) {
  const { t } = ctx;
  return `<section class="section profile" id="profile" aria-labelledby="profile-title">
<div class="wrap">
<div class="section__head">
<h2 class="section__title" id="profile-title">${esc(t.profile.title)}</h2>
</div>
<p class="profile__intro">${esc(t.profile.intro)}</p>
</div>
</section>`;
}

function contact(ctx) {
  const { site, t } = ctx;
  const links = site.links.filter((l) => l.url && l.contact !== false);
  const linkRow = links.length
    ? `<div class="contact__links">${links.map((l) => `<a href="${esc(l.url)}" rel="me noopener">${esc(l.label)}</a>`).join('')}</div>`
    : '';
  const c = t.contact;
  const errors = { ...c.errors, fail: c.errors.fail.replace('{email}', site.email) };
  const topics = Object.entries(c.topics).map(([id, label]) => `<label class="form__topic"><input type="radio" name="topic" value="${id}"><span>${esc(label)}</span></label>`).join('\n');
  const apps = site.projects.map((p) => p.name).map((n) => `<option>${esc(n)}</option>`).join('');
  return `<section class="section contact" id="contact" aria-labelledby="contact-title">
<div class="wrap">
<h2 class="contact__title" id="contact-title">${esc(t.contact.title)}</h2>
<p class="contact__text">${esc(c.text)}</p>
<form class="form" id="contactForm" novalidate data-endpoint="${esc(site.contactEndpoint)}" data-errors="${esc(JSON.stringify(errors))}" data-hints="${esc(JSON.stringify(c.hints))}" data-sending="${esc(c.sending)}">
<fieldset class="form__topics">
<legend class="vh">${esc(c.topic)}</legend>
${topics}
</fieldset>
<div class="form__rest" id="contactRest" hidden>
<label class="form__field" data-for="feedback"><span class="form__label">${esc(c.app)}</span>
<select name="app" aria-describedby="err-app"><option value="">${esc(c.appPick)}</option>${apps}<option>${esc(c.appNone)}</option></select><span class="form__error" id="err-app" hidden></span></label>
<div class="form__pair" data-for="coop project" hidden>
<label class="form__field"><span class="form__label">${esc(c.who)}</span>
<input name="who" type="text" maxlength="120" autocomplete="organization" aria-describedby="err-who"><span class="form__error" id="err-who" hidden></span></label>
<label class="form__field"><span class="form__label">${esc(c.link)} <i>${esc(c.optional)}</i></span>
<input name="link" type="text" inputmode="url" maxlength="300" autocomplete="url" autocapitalize="off" spellcheck="false"></label>
</div>
<label class="form__field"><span class="form__label">${esc(c.message)}</span>
<textarea name="message" rows="5" maxlength="4000" placeholder="${esc(c.hints.feedback)}" aria-describedby="err-message"></textarea><span class="form__error" id="err-message" hidden></span></label>
<label class="form__field"><span class="form__label">${esc(c.email)} <i data-for="feedback">${esc(c.optional)}</i></span>
<input name="email" type="email" maxlength="254" autocomplete="email" aria-describedby="err-email hint-email"><span class="form__error" id="err-email" hidden></span><span class="form__hint" id="hint-email" data-for="feedback">${esc(c.emailHint)}</span></label>
<div class="form__trap" aria-hidden="true"><input name="website" type="text" tabindex="-1" autocomplete="off"></div>
<div class="form__end">
<button class="btn btn--primary" type="submit">${esc(c.send)}</button>
<a class="form__privacy" href="${ctx.root}impressum/#datenschutz">${esc(c.privacy)}</a>
</div>
<p class="form__error form__status" role="alert" hidden></p>
</div>
</form>
<div class="form__done" id="contactDone" tabindex="-1" hidden>
<h3>${esc(c.doneTitle)}</h3>
<p>${esc(c.doneText)}</p>
<button class="btn" type="button">${esc(c.again)}</button>
</div>
<noscript><style>#contactForm{display:none}</style><p class="contact__text">${esc(c.noscript)} <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p></noscript>
${linkRow}
</div>
</section>`;
}

function footer(ctx) {
  const { site, t, root, year } = ctx;
  const otherHref = `${root}${t.otherPath}`;
  const channels = socials(site).map((l) => `<a href="${esc(l.url)}" rel="me noopener" target="_blank" aria-label="${esc(t.footer.follow.replace('{name}', l.label))}" title="${esc(`${l.label} ${l.handle || ''}`.trim())}">${svgGlyph(l.id)}</a>`).join('');
  return `<footer class="foot">
<div class="wrap">
<div class="foot__brand">
<p class="foot__meta">© ${year} ${esc(site.brand)}</p>
${channels ? `<nav class="foot__social" aria-label="${esc(t.footer.social)}">${channels}</nav>` : ''}
</div>
<div class="foot__links">
<a href="${root}impressum/">${esc(t.footer.imprint)}</a>
<a href="${root}impressum/#datenschutz">${esc(t.footer.privacy)}</a>
<a href="${otherHref}" hreflang="${t.otherLang}" lang="${t.otherLang}" data-lang="${t.otherLang}">${esc(t.otherLabel)}</a>
<button type="button" data-theme-toggle>${esc(t.palette.items.theme)}</button>
</div>
</div>
</footer>`;
}

function palette(ctx) {
  const { site, t, root } = ctx;
  const p = t.palette;
  const otherHref = `${root}${t.otherPath}`;
  const item = (action, target, label, inner, sub, keys) => `<li class="pal__item" role="option" aria-selected="false" data-action="${action}"${target ? ` data-target="${esc(target)}"` : ''} data-keys="${esc((keys || label).toLowerCase())}">${inner}<span>${esc(label)}</span>${sub ? `<span class="pal__sub">${esc(sub)}</span>` : ''}</li>`;
  const pages = [
    item('goto', '#projects', t.nav.projects, glyph('hash')),
    item('goto', '#architectures', t.nav.architectures, glyph('hash')),
    item('goto', '#services', t.nav.services, glyph('hash')),
    item('goto', '#profile', t.nav.profile, glyph('hash')),
    item('goto', '#contact', t.nav.contact, glyph('hash')),
    item('goto', '#top', p.items.top, glyph('up'))
  ].join('\n');
  const apps = site.projects.map((pr) => item('open', appHref(t, pr), pr.name, `<span class="pal__icon" aria-hidden="true">${icon(ctx, pr, 28)}</span>`, pr.host, `${pr.name} ${t.projects.items[pr.id].tagline.replace(/\u2011/g, '-')}`)).join('\n');
  const actions = [
    item('lang', otherHref, p.items.lang, glyph('globe'), null, `${p.items.lang} ${t.otherLabel}`),
    item('theme', '', p.items.theme, glyph('theme')),
    item('copy', site.email, p.items.copy, glyph('copy')),
    item('goto', '#contact', p.items.mail, glyph('mail')),
    item('open', `${root}impressum/`, p.items.imprint, glyph('doc'))
  ].join('\n');
  const channels = socials(site).map((l) => item('ext', l.url, l.label, glyph(l.id), l.handle, `${l.label} ${l.handle || ''} social`)).join('\n');
  return `<dialog class="pal" id="palette" aria-label="${esc(t.nav.palette)}">
<input class="pal__input" id="pal-input" type="text" placeholder="${esc(p.placeholder)}" autocomplete="off" autocapitalize="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" aria-label="${esc(t.nav.palette)}">
<ul class="pal__list" id="pal-list" role="listbox" aria-label="${esc(t.nav.palette)}">
<li class="pal__group" role="presentation">${esc(p.groups.pages)}</li>
${pages}
<li class="pal__group" role="presentation">${esc(p.groups.projects)}</li>
${apps}
<li class="pal__group" role="presentation">${esc(p.groups.actions)}</li>
${actions}
${channels ? `<li class="pal__group" role="presentation">${esc(p.groups.social)}</li>
${channels}` : ''}
</ul>
<p class="pal__empty" hidden>${esc(p.empty)}</p>
<div class="pal__foot">${esc(p.hint)}</div>
</dialog>`;
}

function scripts(ctx) {
  return `<script src="${ctx.root}${ctx.scripts.app}" defer></script>`;
}

export function renderHome(ctx) {
  ctx = { ...ctx, kind: 'home' };
  const { site, t } = ctx;
  const page = {
    kind: 'home',
    lang: t.lang,
    title: t.title,
    description: t.description,
    url: `${site.origin}/${t.path}`,
    index: true,
    alternates: true
  };
  return `${head(ctx, page)}
<body>
<a class="skip" href="#main">${esc(t.skip)}</a>
${intro()}
${header(ctx, false)}
<main id="main">
${hero(ctx)}
${projects(ctx)}
${architectures(ctx)}
${services(ctx)}
${profile(ctx)}
${contact(ctx)}
</main>
${footer(ctx)}
${palette(ctx)}
${scripts(ctx)}
</body>
</html>
`;
}

export function renderImprint(ctx) {
  ctx = { ...ctx, kind: 'imprint' };
  const { site, t } = ctx;
  const im = t.imprint;
  const page = {
    kind: 'imprint',
    lang: 'de',
    title: im.metaTitle,
    description: im.description,
    url: `${site.origin}/impressum/`,
    index: true,
    alternates: false
  };
  const privacy = im.privacy.map((p) => `<p>${esc(p)}</p>`).join('\n');
  const address = [site.imprint.name, site.imprint.street, site.imprint.city].filter(Boolean).map(esc).join('<br>');
  return `${head(ctx, page)}
<body>
<a class="skip" href="#main">${esc(t.skip)}</a>
${header(ctx, true)}
<main id="main">
<section class="page">
<div class="wrap">
<h1 class="page__title">${esc(im.title)}</h1>
<div class="page__body">
<p class="muted">${esc(im.law)}</p>
<address>${address}</address>
<p>${esc(im.contactLabel)}: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>
<p class="muted">${esc(im.responsible)}: ${esc(site.imprint.name)}</p>
<h2 id="datenschutz">${esc(im.privacyTitle)}</h2>
${privacy}
</div>
</div>
</section>
</main>
${footer(ctx)}
${palette(ctx)}
${scripts(ctx)}
</body>
</html>
`;
}

export function renderNotFound(ctx, en) {
  ctx = { ...ctx, kind: 'notfound' };
  const { site, t } = ctx;
  const page = {
    kind: 'notfound',
    lang: 'de',
    title: `${t.notFound.title} | talfahrt`,
    description: t.notFound.text,
    url: `${site.origin}/404.html`,
    index: false,
    alternates: false
  };
  return `${head(ctx, page)}
<body>
<a class="skip" href="#main">${esc(t.skip)}</a>
${header(ctx, true)}
<main id="main">
<section class="page">
<div class="wrap notfound">
<h1 class="page__title">${esc(t.notFound.title)}</h1>
<p class="page__body">${esc(t.notFound.text)}</p>
<p class="page__body" lang="en">${esc(en.notFound.text)}</p>
<a class="btn btn--primary" href="${site.origin}/">${esc(t.notFound.back)}</a>
</div>
</section>
</main>
${footer(ctx)}
${palette(ctx)}
${scripts(ctx)}
</body>
</html>
`;
}
