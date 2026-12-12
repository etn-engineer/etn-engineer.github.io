// ETN site: the new design's motion, our story with the 3D eagle, and content from the admin panel.
import { esc, extractDefaults, applyContent } from './content.js';
import { EN, TEXT, UI } from './i18n.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const hasGsap = !!(window.gsap && window.ScrollTrigger);
const isHome = document.body.classList.contains('page-home');
if (hasGsap && !reduce) document.documentElement.classList.add('js-anim');

/* ---------------------------------------------------------------- language */
let LANG = localStorage.getItem('etn-lang') === 'en' ? 'en' : 'ar';
const t = k => UI[LANG][k] ?? UI.ar[k] ?? k;
const norm = x => x.replace(/\s+/g, ' ').trim();
const AR = /[؀-ۿ]/;
// the fixed words of the design: remember the Arabic once, swap per language
const textNodes = [], attrNodes = [];
(function collect() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (!AR.test(n.nodeValue) || n.parentElement.closest('[data-c], script, style, #admin-root, #pd-body, #track, #papers, #constel, #marquee')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n; (n = walker.nextNode());) textNodes.push([n, n.nodeValue]);
  for (const el of document.querySelectorAll('[aria-label], img[alt]')) {
    if (el.closest('#admin-root')) continue;
    for (const a of ['aria-label', 'alt']) { const v = el.getAttribute(a); if (v && AR.test(v)) attrNodes.push([el, a, v]); }
  }
})();
function applyLang() {
  const root = document.documentElement;
  root.lang = LANG; root.dir = LANG === 'en' ? 'ltr' : 'rtl';
  for (const [n, ar] of textNodes) {
    if (LANG === 'ar') { n.nodeValue = ar; continue; }
    const en = TEXT[norm(ar)];
    if (en) n.nodeValue = (/^\s/.test(ar) ? ' ' : '') + en + (/\s$/.test(ar) ? ' ' : '');
  }
  for (const [el, a, ar] of attrNodes) el.setAttribute(a, LANG === 'en' ? (TEXT[norm(ar)] || ar) : ar);
  const b = $('#lang-toggle');
  if (b) { b.textContent = t('switchTo'); b.setAttribute('aria-label', t('switchLabel')); b.lang = LANG === 'en' ? 'ar' : 'en'; }
  document.title = isHome ? t('pageHome') : t('pageIdentity');
}
const pick = (o, k) => (LANG === 'en' && o[k + 'En']) ? o[k + 'En'] : (o[k] || '');
// on the team's server the data comes from /api; on a static host it comes from data/*.json
async function getData(name, fallback) {
  const urls = document.body.hasAttribute('data-static') ? [`data/${name}.json`] : [`/api/${name}`, `data/${name}.json`];
  for (const url of urls) {
    try { const r = await fetch(url, { cache: 'no-store' }); if (r.ok) return await r.json(); } catch {}
  }
  return fallback;
}

/* ---------------------------------------------------------------- content from the admin panel */
const DEFAULTS = extractDefaults(document);
window.__etnDefaults = DEFAULTS;
let content = {};
function splitStatement() {
  const st = $('#statement');
  if (!st) return;
  st.innerHTML = st.innerHTML.replace(/(<strong>.*?<\/strong>)|([^\s<]+)/g, (m, strong, w) => `<span class="w">${strong || w}</span>`);
  if (hasGsap && !reduce) gsap.set('#statement .w', { opacity: .14 });
}
function useContent(c) {
  content = c || {};
  applyContent(content, DEFAULTS, LANG, EN);
  splitStatement();
  if (hasGsap && motionReady) {
    statementTween?.scrollTrigger?.kill(); statementTween?.kill();
    startStatement();
    ScrollTrigger.refresh();
  }
}
let statementTween = null, motionReady = false;
function startStatement() {
  if (!$('#statement') || !hasGsap || reduce) return;
  statementTween = gsap.to('#statement .w', { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: '#statement', start: 'top 78%', end: 'bottom 45%', scrub: true } });
}
splitStatement();
applyLang();
useContent({});
getData('content', {}).then(useContent);
window.addEventListener('etn:content-changed', () => getData('content', {}).then(useContent));
function setLang(l) {
  LANG = l; localStorage.setItem('etn-lang', l);
  applyLang(); useContent(content); renderProjects(); renderPapers(); renderTeamNames();
  if (window.ScrollTrigger) ScrollTrigger.refresh();
}
document.addEventListener('click', e => { if (e.target.closest('#lang-toggle')) setLang(LANG === 'en' ? 'ar' : 'en'); });

/* ---------------------------------------------------------------- voice marquee */
const VOICE = ['Rise above', 'أعلى من النسر', 'Built in 48 hours.', 'نظام حضور بثانيتين، بدون ورق.', 'SOFTWARE · AI · EMBEDDED · WEB', 'قصير. محدد. واثق.'];
if ($('#marquee')) {
  const vItems = VOICE.map((v, i) => `<span class="${/[؀-ۿ]/.test(v) ? 'ar' : ''} ${i % 3 === 2 ? 'out' : ''}">${v}</span><i></i>`).join('');
  $('#marquee').innerHTML = vItems + vItems;
}

/* ---------------------------------------------------------------- team constellation (members from the admin panel) */
let TEAM = [];
const POS = [[150, 380], [225, 280], [300, 180], [375, 280], [450, 380]];
const cons = $('#constel'), mc = $('#member');
if (cons) {
  let g = '<g stroke="#C9CCE8" stroke-opacity=".28" stroke-width="2" fill="none">';
  g += `<path d="M150 380 L225 280 L300 180 L375 280 L450 380" stroke-dasharray="6 8"/><path d="M225 280 L375 280" stroke-opacity=".12"/></g>`;
  g += '<line x1="300" y1="160" x2="300" y2="104" stroke="#E8B04A" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="2 5"/>';
  POS.forEach(([x, y], i) => {
    g += `<g class="m" data-i="${i}" tabindex="0"><circle cx="${x}" cy="${y}" r="34" fill="#2A3BA8" fill-opacity=".14"/>` +
      `<circle class="core" cx="${x}" cy="${y}" r="11" fill="#fff"/><text x="${x}" y="${y + 58}" text-anchor="middle">0${i + 1}</text></g>`;
  });
  g += '<g class="goal" tabindex="0"><circle cx="300" cy="78" r="44" fill="#E8B04A" fill-opacity=".1"/><circle cx="300" cy="78" r="15" fill="#E8B04A"/>' +
    '<text x="300" y="30" text-anchor="middle" fill="#E8B04A">GOAL</text></g>';
  cons.innerHTML = g;
  const T = t;
  const showMember = i => {
    const m = TEAM[i] || {};
    mc.innerHTML = `<b>${esc(pick(m, 'name') || T('member') + (i + 1))}</b><span>${esc(pick(m, 'role') || T('memberRole'))}</span>`;
  };
  $$('.m', cons).forEach(el => { el.addEventListener('mouseenter', () => showMember(+el.dataset.i)); el.addEventListener('focus', () => showMember(+el.dataset.i)); });
  const goal = () => { mc.innerHTML = `<b>${esc(t('goal'))}</b><span>${esc(t('goalText'))}</span>`; };
  $('.goal', cons).addEventListener('mouseenter', goal);
  $('.goal', cons).addEventListener('focus', goal);
  const loadTeam = () => getData('team', []).then(list => { TEAM = Array.isArray(list) ? list : []; renderTeamNames(); });
  loadTeam();
  window.addEventListener('etn:team-changed', loadTeam);
}

function renderTeamNames() {
  if (!cons) return;
  $$('.m text', cons).forEach((el, i) => { el.textContent = TEAM[i] ? pick(TEAM[i], 'name') : `0${i + 1}`; });
}

/* ---------------------------------------------------------------- research papers */
let PAPERS = [];
const papersEl = $('#papers');
function renderPapers() {
  if (!papersEl) return;
  if (!PAPERS.length) { papersEl.innerHTML = `<li class="rpaper empty"><p>${esc(t('noPapers'))}</p></li>`; return; }
  papersEl.innerHTML = PAPERS.map(r => {
    const title = pick(r, 'title'), other = LANG === 'en' ? (r.titleEn ? '' : '') : r.titleEn;
    const abs = pick(r, 'abstract');
    const meta = [r.authors && `<b>${esc(r.authors)}</b>`, esc(pick(r, 'venue')), esc(pick(r, 'field'))].filter(Boolean).join(' · ');
    return `<li class="rpaper">
      <div class="yr">${esc(r.year || '—')}</div>
      <div>
        <h3>${esc(title)}</h3>${other ? `<div class="en-title">${esc(other)}</div>` : ''}
        ${meta ? `<p class="meta">${meta}</p>` : ''}
        ${abs ? `<details><summary>${esc(t('abstract'))}</summary><p>${esc(abs)}</p></details>` : ''}
      </div>
      <div class="acts">
        ${r.file ? `<a class="btn primary" href="${esc(r.file)}" target="_blank" rel="noopener" data-hover>${esc(t('read'))}</a>` : ''}
        ${r.link ? `<a class="btn" href="${esc(r.link)}" target="_blank" rel="noopener" data-hover>${esc(t('visit'))} <span class="arr">↗</span></a>` : ''}
      </div>
    </li>`;
  }).join('');
}
const loadPapers = () => getData('research', []).then(list => { PAPERS = Array.isArray(list) ? list : []; renderPapers(); if (window.ScrollTrigger) ScrollTrigger.refresh(); });
loadPapers();
window.addEventListener('etn:research-changed', loadPapers);

/* ---------------------------------------------------------------- starfield (with parallax + shooting stars) */
const cv = $('#stars'), cx = cv.getContext('2d');
let W, H, stars = [], mouse = { x: 0, y: 0, tx: 0, ty: 0 }, shoot = null;
function resizeStars() {
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = Math.round(Math.min(260, W * H / 6500));
  stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * .9 + .1, r: Math.random() * 1.3 + .25, t: Math.random() * 6.28, s: .6 + Math.random() * 1.8 }));
}
resizeStars(); addEventListener('resize', resizeStars);
addEventListener('pointermove', e => { mouse.tx = e.clientX / W - .5; mouse.ty = e.clientY / H - .5; });
function drawStars(now) {
  requestAnimationFrame(drawStars);
  if (document.hidden) return;
  mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
  const sy = scrollY;
  cx.clearRect(0, 0, W, H);
  for (const s of stars) {
    const tw = reduce ? .8 : .55 + .45 * Math.sin(now / 1000 * s.s + s.t);
    const x = s.x - mouse.x * 40 * s.z;
    let y = (s.y - sy * .12 * s.z - mouse.y * 30 * s.z) % H;
    if (y < 0) y += H;
    cx.globalAlpha = tw * (.35 + s.z * .65);
    cx.fillStyle = s.z > .85 ? '#F6CB72' : '#DDE1FF';
    cx.beginPath(); cx.arc(x, y, s.r * (.6 + s.z), 0, 6.283); cx.fill();
  }
  if (!reduce) {
    if (!shoot && Math.random() < .004) shoot = { x: Math.random() * W * .8 + W * .2, y: Math.random() * H * .4, l: 0 };
    if (shoot) {
      shoot.l += 18; const len = Math.min(140, shoot.l), hx = shoot.x - shoot.l, hy = shoot.y + shoot.l * .45;
      const gr = cx.createLinearGradient(hx, hy, hx + len, hy - len * .45);
      gr.addColorStop(0, 'rgba(246,203,114,.9)'); gr.addColorStop(1, 'rgba(246,203,114,0)');
      cx.globalAlpha = 1; cx.strokeStyle = gr; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(hx + len, hy - len * .45); cx.stroke();
      if (shoot.l > W) shoot = null;
    }
  }
  cx.globalAlpha = 1;
}
requestAnimationFrame(drawStars);

/* ---------------------------------------------------------------- golden cursor */
if (finePointer && !reduce) {
  document.body.classList.add('has-cursor');
  const cur = $('#cursor'), dot = $('.dot', cur), ring = $('.ring', cur);
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px, ${y}px)`; });
  (function loop() { rx += (x - rx) * .16; ry += (y - ry) * .16; ring.style.transform = `translate(${rx}px, ${ry}px)`; requestAnimationFrame(loop); })();
  document.addEventListener('pointerover', e => cur.classList.toggle('hover', !!e.target.closest('[data-hover], a, button')));
  $$('.magnet').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
  $$('.tilt').forEach(c => {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      c.style.transform = `rotateY(${(px - .5) * 10}deg) rotateX(${(.5 - py) * 10}deg) translateZ(0)`;
      c.style.setProperty('--mx', px * 100 + '%'); c.style.setProperty('--my', py * 100 + '%');
    });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });
}

/* ---------------------------------------------------------------- nav, progress */
const nav = $('#nav'), prog = $('#progress');
const links = [];
function onScrollNav() {
  const max = document.documentElement.scrollHeight - innerHeight;
  prog.style.width = (scrollY / Math.max(1, max) * 100) + '%';
  nav.classList.toggle('solid', scrollY > 40);
  if (!isHome) return;
  let cur = '';
  for (const a of links) { const s = $(a.hash); if (s && s.getBoundingClientRect().top < innerHeight * .4) cur = a.hash; }
  links.forEach(a => a.classList.toggle('on', a.hash === cur));
}
addEventListener('scroll', onScrollNav, { passive: true }); onScrollNav();

/* ---------------------------------------------------------------- the hidden admin: five taps on the top logo */
let taps = [], tapTimer = null;
$('#brand')?.addEventListener('click', e => {
  e.preventDefault();
  const now = Date.now();
  taps = taps.filter(t => now - t < 2500);
  taps.push(now);
  clearTimeout(tapTimer);
  if (taps.length >= 5 && !document.body.hasAttribute('data-static')) { taps = []; import('./admin.js').then(m => m.openAdmin()); return; }
  // a single tap still works as a normal link, once the taps stop
  tapTimer = setTimeout(() => {
    if (taps.length !== 1) { taps = []; return; }
    taps = [];
    if (isHome) { lenis ? lenis.scrollTo(0, { duration: 1.4 }) : scrollTo({ top: 0, behavior: 'smooth' }); }
    else goTo('index.html');
  }, 450);
});

/* ---------------------------------------------------------------- a soft veil between the two pages */
const pagePath = p => p.replace(/index\.html$/, '');
const samePage = url => pagePath(url.pathname) === pagePath(location.pathname);
const veil = $('#veil');
function goTo(href, parch) {
  veil?.classList.toggle('parch', !!parch);
  veil?.classList.add('on');
  setTimeout(() => { location.href = href; }, reduce ? 0 : parch ? 650 : 340);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || a.id === 'brand' || e.defaultPrevented || e.metaKey || e.ctrlKey || a.target === '_blank') return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || samePage(url)) return;
  e.preventDefault();
  goTo(url.href, /identity\.html$/.test(url.pathname));
});
addEventListener('pageshow', () => veil?.classList.remove('on'));

/* ---------------------------------------------------------------- projects from the admin panel */
let PROJECTS = [];
const track = $('#track');
const peakSvg = '<svg class="bgpeak" viewBox="0 0 400 440" aria-hidden="true"><path d="M70 420 L200 210 L330 420" fill="none" stroke="#5B5F80" stroke-opacity=".35" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M70 370 L200 160 L330 370" fill="none" stroke="#C9CCE8" stroke-opacity=".4" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M70 320 L200 110 L330 320" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/><circle cx="200" cy="62" r="17" fill="#E8B04A"/></svg>';
function renderProjects() {
  if (!track) return;
  track.innerHTML = PROJECTS.map((p, i) => {
    const img = p.cover || p.images?.[0];
    const big = p.titleEn || p.title;
    const meta = [pick(p, 'field'), p.year].filter(Boolean).join(' · ');
    return `<article class="proj" data-open="${i}" tabindex="0" role="button" aria-label="${esc(pick(p, 'title'))}" data-hover>
      ${img ? `<img class="cover" src="${esc(img)}" alt="" loading="lazy"><i class="shade"></i>` : peakSvg}
      <div class="body">
        <div class="top"><span class="no">${esc(meta || 'PROJECT')}</span>${p.video?.src ? '<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>' : (i === 0 ? '<span class="tagpill gold">NEW PROJECT</span>' : '')}</div>
        <div><h3>${esc(big)}</h3>${p.titleEn && LANG === 'ar' ? `<div class="ar">${esc(p.title)}</div>` : ''}${pick(p, 'summary') ? `<div class="line">${esc(pick(p, 'summary'))}</div>` : ''}</div>
        <div class="stack">${(p.tags || []).map(s => `<span class="tagpill">${esc(s)}</span>`).join('')}<span class="open">${esc(t('open'))}</span></div>
      </div>
    </article>`;
  }).join('') + `<article class="proj end"><div><h3>Your idea?</h3><p>${esc(t('idea'))} <a href="#contact" style="text-decoration:underline">${esc(t('write'))}</a></p></div></article>`;
}
function loadProjects() {
  if (!track) return Promise.resolve();
  return getData('projects', [])
    .then(list => { PROJECTS = Array.isArray(list) ? list : []; renderProjects(); if (hasGsap) ScrollTrigger.refresh(); });
}
window.addEventListener('etn:projects-changed', loadProjects);

const dlg = $('#project-dialog');
const youTubeId = u => (String(u).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/) || [])[1] || '';
function openProject(i) {
  const p = PROJECTS[i];
  if (!p || !dlg) return;
  const v = p.video?.src || '';
  let media = '';
  if (v) {
    const yt = youTubeId(v);
    media = yt ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(t('video'))}: ${esc(pick(p, 'title'))}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
      : `<video src="${esc(v)}" ${p.cover ? `poster="${esc(p.cover)}"` : ''} controls playsinline preload="metadata"></video>`;
  } else if (p.cover) media = `<img src="${esc(p.cover)}" alt="${esc(p.title)}">`;
  const imgs = [...(v && p.cover ? [p.cover] : []), ...(p.images || [])];
  const paras = (pick(p, 'description') || pick(p, 'summary')).split(/\n\s*\n|\n/).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('');
  $('#pd-body').innerHTML = `
    <h2 class="pd-title" id="pd-title">${esc(pick(p, 'title'))}</h2>
    ${p.titleEn && LANG === 'ar' ? `<div class="pd-en">${esc(p.titleEn)}</div>` : ''}
    <p class="pd-sub">${esc([pick(p, 'field'), p.year].filter(Boolean).join(' · '))}</p>
    ${media ? `<div class="pd-media">${media}</div>` : ''}
    <div class="pd-text">${paras}</div>
    ${p.tags?.length ? `<ul class="pd-tags">${p.tags.map(x => `<li class="tagpill">${esc(x)}</li>`).join('')}</ul>` : ''}
    ${imgs.length ? `<div class="pd-gallery">${imgs.map((src, k) => `<button type="button" data-zoom="${esc(src)}" aria-label="${esc(t('zoom'))} ${k + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
    ${p.links?.length ? `<div class="pd-links">${p.links.map(l => `<a class="btn primary" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label || t('link'))} <span class="arr">↗</span></a>`).join('')}</div>` : ''}`;
  dlg.showModal();
  dlg.scrollTop = 0;
  document.body.classList.add('locked');
  lenis?.stop();
}
dlg?.addEventListener('close', () => { document.body.classList.remove('locked'); lenis?.start(); $$('video, iframe', dlg).forEach(m => m.remove()); });
dlg?.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) return dlg.close();
  const z = e.target.closest('[data-zoom]');
  if (z) {
    const lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = `<img src="${esc(z.dataset.zoom)}" alt="">`;
    lb.addEventListener('click', () => lb.remove());
    dlg.appendChild(lb);
  }
});
track?.addEventListener('click', e => { const c = e.target.closest('[data-open]'); if (c && !e.target.closest('a')) openProject(+c.dataset.open); });
track?.addEventListener('keydown', e => { const c = e.target.closest('[data-open]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openProject(+c.dataset.open); } });

/* ---------------------------------------------------------------- the story: our 3D eagle holds the screen while the chapters pass */
let sky = null;
const story = $('#story'), tales = $$('.tale'), rails = $$('#rail .r');
function storyProgress() {
  const mid = innerHeight / 2;
  const open = $('.story-open').getBoundingClientRect();
  const first = tales[0].getBoundingClientRect();
  const fm = first.top + first.height / 2, om = open.top + open.height / 2;
  if (fm > mid) return Math.max(0, Math.min(1, 1 - (fm - mid) / Math.max(1, fm - om)));
  for (let i = 0; i < tales.length; i++) {
    const r = tales[i].getBoundingClientRect(), c = r.top + r.height / 2;
    const next = tales[i + 1];
    if (!next) return 5 + Math.max(0, Math.min(1, (mid - c) / r.height));
    const rn = next.getBoundingClientRect(), cn = rn.top + rn.height / 2;
    if (mid >= c && mid < cn) return i + 1 + (mid - c) / (cn - c);
  }
  return 6;
}
let introPlayed = false;
function onStoryScroll() {
  if (!story || !tales.length) return;
  const r = story.getBoundingClientRect();
  const inView = r.top < innerHeight && r.bottom > 0;
  const p = storyProgress();
  const cur = Math.min(4, Math.max(0, Math.round(p) - 1));
  rails.forEach((el, k) => el.classList.toggle('on', p > .6 && k === cur));
  if (!sky) return;
  sky.setVisible(inView);
  sky.setProgress(p);
  if (inView && !introPlayed && r.top < innerHeight * .5) { introPlayed = true; sky.restartIntro(); }
}
if ($('#sky')) {
  import('./eagle.js').then(m => { sky = m.createSky($('#sky')); onStoryScroll(); })
    .catch(() => { $('#stage')?.classList.add('no-webgl'); });
  addEventListener('scroll', onStoryScroll, { passive: true });
  addEventListener('resize', onStoryScroll);
}

/* ---------------------------------------------------------------- no GSAP (offline) or reduced motion: everything just shows */
let lenis = null;
if (!hasGsap || reduce) {
  $('#intro')?.remove();
  if ($('#code')) $('#code').innerHTML = '<span class="s">"Etana"</span>.<span class="f">replace</span>(<span class="s">/a/g</span>, <span class="s">""</span>).<span class="f">toUpperCase</span>()<br><span class="c">// → "ETN"</span>';
  loadProjects();
} else {
  runMotion();
}

function runMotion() {
  gsap.registerPlugin(ScrollTrigger);
  motionReady = true;
  if (window.Lenis) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href*="#"]').forEach(a => a.addEventListener('click', e => {
      const url = new URL(a.href, location.href);
      if (!samePage(url) || !url.hash) return;
      const t = $(url.hash);
      if (t) { e.preventDefault(); lenis.scrollTo(t, { duration: 1.8 }); }
    }));
    if (location.hash && $(location.hash)) setTimeout(() => lenis.scrollTo($(location.hash), { immediate: true }), 60);
  }

  const len = el => el.getTotalLength();
  function prep(path) { if (!path) return; const l = len(path); gsap.set(path, { strokeDasharray: l, strokeDashoffset: l, opacity: 0 }); }

  /* intro: the logo builds itself, once per visit */
  const introEl = $('#intro');
  const seen = sessionStorage.getItem('etn-intro') === '1' || !!location.hash;
  if (introEl && !seen) {
    sessionStorage.setItem('etn-intro', '1');
    prep($('.i-peak')); prep($('.i-word'));
    document.body.classList.add('locked');
    lenis && lenis.stop();
    const intro = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: endIntro });
    intro.from('#intro .bar.t', { yPercent: -100, duration: .9, ease: 'power4.out' })
      .from('#intro .bar.b', { yPercent: 100, duration: .9, ease: 'power4.out' }, '<')
      .from('.i-frame', { scale: .6, opacity: 0, transformOrigin: '48px 48px', duration: 1, ease: 'expo.out' }, '-=.2')
      .to('.i-peak', { strokeDashoffset: 0, opacity: 1, duration: 1.1, ease: 'power2.inOut' }, '-=.4')
      .from('.i-dot', { y: -60, opacity: 0, duration: .9, ease: 'bounce.out' }, '-=.15')
      .to('.i-word', { strokeDashoffset: 0, opacity: 1, duration: 1.3, ease: 'power2.inOut' }, '-=.4')
      .to('#intro .tag', { opacity: 1, letterSpacing: '.18em', duration: 1.1 }, '-=.6')
      .to({}, { duration: .5 });
    function endIntro() {
      const out = gsap.timeline({ onComplete() { $('#intro')?.remove(); document.body.classList.remove('locked'); lenis && lenis.start(); ScrollTrigger.refresh(); } });
      out.to('#intro .center', { scale: 1.08, opacity: 0, duration: .8, ease: 'power2.in' })
        .to('#intro .bar.t', { yPercent: -100, duration: 1, ease: 'expo.inOut' }, '-=.2')
        .to('#intro .bar.b', { yPercent: 100, duration: 1, ease: 'expo.inOut' }, '<')
        .to('#intro', { opacity: 0, duration: .8 }, '-=.5')
        .add(heroIn, '-=.7');
    }
    $('#skip').addEventListener('click', () => { intro.progress(1); });
  } else {
    introEl?.remove();
    setTimeout(() => heroIn(), 50);
  }

  /* hero */
  const hasHero = !!$('#hero');
  if (hasHero) {
    ['.p1', '.p2', '.p3'].forEach(s => prep($('.ascend ' + s)));
    gsap.set('#hero h1 .line > span', { yPercent: 110 });
    gsap.to('#hero .ascend', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('#hero h1', { yPercent: -25, opacity: .2, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
    addEventListener('pointermove', e => {
      const px = e.clientX / innerWidth - .5, py = e.clientY / innerHeight - .5;
      gsap.to('.ascend .p1', { x: px * 14, y: py * 10, duration: 1.2, overwrite: 'auto' });
      gsap.to('.ascend .p2', { x: px * 8, y: py * 6, duration: 1.2, overwrite: 'auto' });
      gsap.to('.ascend .p3', { x: px * 4, y: py * 3, duration: 1.2, overwrite: 'auto' });
      gsap.to('.ascend .halo', { x: px * 24, y: py * 18, duration: 1.4, overwrite: 'auto' });
    });
  }
  function heroIn() {
    if (!hasHero) {
      gsap.to('#identity-hero [data-reveal]', { opacity: 1, y: 0, duration: 1.1, stagger: .1, startAt: { y: 30 } });
      return;
    }
    const t = gsap.timeline({ defaults: { ease: 'expo.out' } });
    t.to('#hero h1 .line > span', { yPercent: 0, duration: 1.4, stagger: .12 })
      .to('.ascend .p3', { strokeDashoffset: 0, opacity: 1, duration: 1.4, ease: 'power2.inOut' }, '-=1.2')
      .to('.ascend .p2', { strokeDashoffset: 0, opacity: 1, duration: 1.4, ease: 'power2.inOut' }, '-=1.15')
      .to('.ascend .p1', { strokeDashoffset: 0, opacity: 1, duration: 1.4, ease: 'power2.inOut' }, '-=1.15')
      .from('.ascend .rider', { y: -120, opacity: 0, duration: 1.3, ease: 'elastic.out(1, .55)' }, '-=.5')
      .from('.ascend .halo', { scale: 0, opacity: 0, svgOrigin: '200 64', duration: 1.6 }, '<')
      .to('#hero [data-reveal]', { opacity: 1, y: 0, duration: 1.1, stagger: .1, startAt: { y: 30 } }, '-=2')
      .from('#hero .meta-row', { opacity: 0, duration: 1 }, '-=.8');
    gsap.to('.ascend .rider', { y: -10, duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 2.5 });
  }

  /* generic reveals */
  $$('[data-reveal]').forEach(el => {
    if (el.closest('#hero') || el.closest('#identity-hero')) return;
    gsap.fromTo(el, { opacity: 0, y: 46, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  startStatement();
  $$('[data-count]').forEach(el => {
    const o = { v: 0 };
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(o, { v: +el.dataset.count || 0, duration: 2.2, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en'); } }) });
  });

  /* our story: chapters rise in as they reach the eagle */
  $$('.tale-text').forEach(el => {
    gsap.fromTo(el.children, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 75%' } });
  });

  /* identity page */
  $$('.map .row').forEach(r => gsap.from($('.arrow', r), { scaleX: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: r, start: 'top 85%' } }));
  if ($('#code')) {
    const CODE = [['s', '"Etana"'], ['p', '.'], ['f', 'replace'], ['p', '('], ['s', '/a/g'], ['p', ', '], ['s', '""'], ['p', ').'], ['f', 'toUpperCase'], ['p', '()'], ['br'], ['c', '// → "ETN"']];
    const codeEl = $('#code');
    ScrollTrigger.create({ trigger: '#code', start: 'top 80%', once: true, onEnter: () => {
      let html = '', i = 0, j = 0;
      const tick = () => {
        if (i >= CODE.length) { codeEl.innerHTML = html + '<span class="caret"></span>'; vowelsFall(); return; }
        const [k, txt] = CODE[i];
        if (k === 'br') { html += '<br>'; i++; } else {
          j++;
          codeEl.innerHTML = html + `<span class="${k === 'p' ? '' : k}">${txt.slice(0, j)}</span>` + '<span class="caret"></span>';
          if (j >= txt.length) { html += `<span class="${k === 'p' ? '' : k}">${txt}</span>`; i++; j = 0; }
        }
        setTimeout(tick, k === 'c' ? 45 : 32);
      };
      tick();
    } });
    gsap.set('#letters span', { yPercent: 60, opacity: 0 });
    ScrollTrigger.create({ trigger: '#letters', start: 'top 80%', once: true, onEnter: () => gsap.to('#letters span', { yPercent: 0, opacity: 1, stagger: .08, duration: 1, ease: 'expo.out' }) });
    function vowelsFall() {
      gsap.timeline()
        .to('#letters .v', { y: 160, rotation: (i) => (i ? 24 : -18), opacity: 0, duration: 1, ease: 'power3.in', stagger: .12 })
        .to('#letters .v', { width: 0, margin: 0, duration: .6, ease: 'expo.inOut' })
        .to('#letters span:not(.v)', { color: '#fff', duration: .4 }, '<')
        .add(() => { $$('#letters span:not(.v)').forEach(s => { s.textContent = s.textContent.toUpperCase(); }); })
        .to('#letters span:not(.v)', { color: '#E8B04A', duration: .3, yoyo: true, repeat: 1 });
    }
  }
  if ($('.anat')) {
    $$('.a-call path').forEach(prep);
    gsap.timeline({ scrollTrigger: { trigger: '.anat', start: 'top 72%' } })
      .from('.a-frame', { scale: .7, opacity: 0, transformOrigin: '48px 48px', duration: 1, ease: 'expo.out' })
      .from('.a-peak', { opacity: 0, y: 20, duration: .8, ease: 'expo.out' }, '-=.6')
      .from('.a-dot', { y: -40, opacity: 0, duration: .9, ease: 'bounce.out' }, '-=.3')
      .to('.a-call path', { strokeDashoffset: 0, opacity: 1, duration: .9, stagger: .15, ease: 'power2.out' })
      .from('.a-nums > *', { opacity: 0, scale: 0, transformOrigin: 'center', duration: .5, stagger: .05, ease: 'back.out(2)' }, '-=.6');
    gsap.to('.a-gap', { opacity: .2, duration: .8, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  }

  /* projects: horizontal film strip, built from the admin panel's list */
  if (track) {
    loadProjects().then(() => {
      const dist = () => Math.max(0, track.scrollWidth - innerWidth);
      gsap.to(track, { x: () => dist(), ease: 'none', scrollTrigger: { trigger: '#projects', start: 'top top', end: () => '+=' + dist(), scrub: 1, pin: '#projects .pin', invalidateOnRefresh: true } });
      ScrollTrigger.refresh();
    });
  }

  /* team constellation */
  if (cons) {
    gsap.from('#constel .m, #constel .goal', { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: 1, stagger: .12, ease: 'back.out(1.8)', scrollTrigger: { trigger: '#constel', start: 'top 75%' } });
    gsap.to('#constel .goal', { y: -8, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  }

  /* finale: the golden rider rises above everything */
  if ($('#contact')) {
    gsap.fromTo('#contact .riser', { y: '60vh', scale: .4 }, { y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '#contact', start: 'top bottom', end: 'center center', scrub: 1 } });
    gsap.from('#contact .final', { yPercent: 40, opacity: 0, letterSpacing: '.05em', duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '#contact .final', start: 'top 85%' } });
  }
  addEventListener('load', () => ScrollTrigger.refresh());
  // safety net: anything still hidden after the page settles is shown
  setTimeout(() => {
    $$('[data-reveal]').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && getComputedStyle(el).opacity === '0') gsap.to(el, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .6 });
    });
  }, 3500);
}

/* ---------------------------------------------------------------- the three-dot menu */
const menuBtn = $('#menu-btn'), menu = $('#menu');
function setMenu(open) {
  if (!menu) return;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? (LANG === 'en' ? 'Close menu' : 'إغلاق القائمة') : (LANG === 'en' ? 'Menu' : 'القائمة'));
  if (open) {
    menu.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('open')));
    document.body.classList.add('locked');
    lenis?.stop();
    setTimeout(() => $('a', menu)?.focus({ preventScroll: true }), 300);
  } else {
    menu.classList.remove('open');
    document.body.classList.remove('locked');
    lenis?.start();
    setTimeout(() => { if (!menu.classList.contains('open')) menu.hidden = true; }, reduce ? 0 : 700);
  }
}
menuBtn?.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
// a section link closes the menu first, then the page scrolls or moves on as usual
menu?.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && menuBtn?.getAttribute('aria-expanded') === 'true') { setMenu(false); menuBtn.focus(); } });
