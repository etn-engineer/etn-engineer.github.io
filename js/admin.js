// Admin panel: opened by tapping the logo five times. Manages projects on the server.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'etn-admin-token';
let root, token = sessionStorage.getItem(KEY) || '', projects = [], lastFocus = null;
// on the published site there is no server: saves go to the GitHub repository instead
const CLOUD = document.body.hasAttribute('data-static');
let cloud = null;
const cloudReady = () => cloud ? Promise.resolve(cloud) : import('./cloud.js?v=mxkhkx0g').then(m => (cloud = m));

function css() {
  if (document.getElementById('admin-css')) return;
  const l = document.createElement('link');
  l.id = 'admin-css'; l.rel = 'stylesheet'; l.href = 'css/admin.css?v=mxkhkx0g';
  document.head.appendChild(l);
}

async function api(path, opts = {}) {
  if (CLOUD) {
    await cloudReady();
    try { return await cloud.api(path, opts); }
    catch (e) {
      if (e.status === 401) { token = ''; sessionStorage.removeItem(KEY); cloud.forgetToken(); showLogin(e.message); throw new Error('auth'); }
      throw e;
    }
  }
  const r = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) },
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/api/login') { token = ''; sessionStorage.removeItem(KEY); showLogin('انتهت الجلسة، سجّل الدخول من جديد.'); throw new Error('auth'); }
  if (!r.ok) throw new Error(data.error || 'صار خطأ، حاول مرة ثانية.');
  return data;
}

function upload(file, onProgress) {
  if (CLOUD) return cloudReady().then(c => c.upload(file, onProgress));
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `/api/upload?name=${encodeURIComponent(file.name)}`);
    x.setRequestHeader('Authorization', `Bearer ${token}`);
    x.upload.onprogress = e => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    x.onload = () => {
      let d = {}; try { d = JSON.parse(x.responseText); } catch {}
      x.status === 200 ? resolve(d.url) : reject(new Error(d.error || 'فشل رفع الملف.'));
    };
    x.onerror = () => reject(new Error('انقطع الاتصال أثناء الرفع.'));
    x.send(file);
  });
}

function fixPreviews(scope) {
  if (!CLOUD || !cloud) return;
  scope.querySelectorAll('img[src^="uploads/"], video[src^="uploads/"]').forEach(el => { el.src = cloud.preview(el.getAttribute('src')); });
}
export function openAdmin() {
  css();
  if (CLOUD) cloudReady();
  if (!root) {
    root = document.createElement('div');
    root.className = 'adm';
    root.setAttribute('data-lenis-prevent', '');
    root.dir = 'rtl';
    root.lang = 'ar';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'لوحة الإدارة');
    document.getElementById('admin-root').appendChild(root);
    new MutationObserver(() => fixPreviews(root)).observe(root, { childList: true, subtree: true });
    root.addEventListener('keydown', e => { if (e.key === 'Escape' && !root.querySelector('.adm-edit')) closeAdmin(); });
  }
  lastFocus = document.activeElement;
  root.hidden = false;
  document.body.style.overflow = 'hidden';
  token ? showList() : showLogin();
}

function closeAdmin() {
  root.hidden = true;
  document.body.style.overflow = '';
  lastFocus && lastFocus.focus && lastFocus.focus();
}

const TABS = [['projects', 'المشاريع'], ['research', 'البحوث'], ['team', 'الفريق'], ['content', 'محتوى الموقع'], ['qr', 'باركود الموقع']];
function frame(inner, tab) {
  const nav = tab ? `<nav class="adm-tabs" aria-label="أقسام لوحة الإدارة">
      <svg class="adm-mini" aria-hidden="true"><use href="#etn-icon"/></svg>
      ${TABS.map(([id, label]) => `<button type="button" data-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}>${label}</button>`).join('')}
      <span class="adm-space"></span>
      <button type="button" class="adm-ghost" data-out>تسجيل الخروج</button>
      <button type="button" class="adm-ghost" data-x>إغلاق اللوحة</button>
    </nav>` : '';
  const banner = CLOUD && tab ? '<p class="adm-cloud">أنت تعدّل الموقع المنشور مباشرة. كل حفظ يبين بالموقع خلال دقيقة تقريباً.</p>' : '';
  root.innerHTML = `<div class="adm-shell">${nav}${banner}${inner}</div>`;
  root.querySelector('[data-x]')?.addEventListener('click', closeAdmin);
  root.querySelector('[data-out]')?.addEventListener('click', async () => {
    try { await api('/api/logout', { method: 'POST' }); } catch {}
    token = ''; sessionStorage.removeItem(KEY); showLogin();
  });
  root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
    ({ projects: showList, research: showResearch, team: showTeam, content: showContent, qr: showQR })[b.dataset.tab]();
  }));
}

/* ---------- login ---------- */
function showLogin(msg = '') {
  frame(`
    <form class="adm-login" novalidate>
      <button type="button" class="adm-ghost adm-x" data-x>إغلاق</button>
      <svg class="adm-logo" aria-hidden="true"><use href="#etn-icon"/></svg>
      <h1>لوحة الإدارة</h1>
      <label>اسم المستخدم<input name="user" autocomplete="username" dir="ltr" required></label>
      <label>كلمة المرور<input name="password" type="password" autocomplete="current-password" dir="ltr" required></label>
      ${CLOUD && !(cloud && cloud.hasToken()) && !localStorage.getItem('etn-gh-token') ? `
      <label>رمز جيت هب (أول مرة بس على هذا الجهاز)<input name="ghtoken" type="password" autocomplete="off" dir="ltr" aria-describedby="gh-help"></label>
      <small id="gh-help">الرمز يخلي اللوحة تحفظ بمستودع الموقع. تسويه من
        <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">إعدادات جيت هب</a>:
        اختار المستودع <b dir="ltr">${esc(document.querySelector('meta[name="etn-repo"]')?.content || '')}</b> وفعّل صلاحية <b dir="ltr">Contents: Read and write</b>.</small>` : ''}
      <p class="adm-err" role="alert">${esc(msg)}</p>
      <button class="adm-btn" type="submit">دخول</button>
    </form>`);
  const f = root.querySelector('form');
  f.user.focus();
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const err = f.querySelector('.adm-err');
    err.textContent = '';
    try {
      if (CLOUD) {
        await cloudReady();
        const btn = f.querySelector('[type=submit]');
        btn.disabled = true; btn.textContent = 'جاري التحقق…';
        try { await cloud.login(f.user.value, f.password.value, f.ghtoken ? f.ghtoken.value : ''); }
        finally { btn.disabled = false; btn.textContent = 'دخول'; }
        token = 'cloud'; sessionStorage.setItem(KEY, token);
        return showList();
      }
      const d = await api('/api/login', { method: 'POST', body: JSON.stringify({ user: f.user.value, password: f.password.value }) });
      token = d.token; sessionStorage.setItem(KEY, token);
      showList();
    } catch (x) {
      err.textContent = x.message === 'Failed to fetch' ? 'السيرفر مو شغّال. شغّل الموقع من ملف «تشغيل الموقع».' : x.message;
    }
  });
}

/* ---------- list ---------- */
async function showList(note = '') {
  frame(`<p class="adm-wait">جاري التحميل…</p>`, 'projects');
  try { projects = await api('/api/projects'); } catch (e) { if (e.message !== 'auth') frame(`<p class="adm-err">${esc(e.message)}</p>`); return; }
  frame(`
    <header class="adm-top">
      <h1>المشاريع <span class="adm-count">${projects.length}</span></h1>
      <div class="adm-actions">
        <button class="adm-btn" type="button" data-new>مشروع جديد</button>
      </div>
    </header>
    ${note ? `<p class="adm-note" role="status">${esc(note)}</p>` : ''}
    ${projects.length ? `<ol class="adm-list">${projects.map((p, i) => {
      const thumb = p.cover || p.images?.[0];
      return `<li>
        <div class="adm-thumb">${thumb ? `<img src="${esc(thumb)}" alt="">` : '<span>بدون صورة</span>'}</div>
        <div class="adm-info">
          <strong>${esc(p.title)}</strong>
          <span>${[p.field, p.year, p.video?.src ? 'فيه فيديو' : '', p.images?.length ? `${p.images.length} صور` : ''].filter(Boolean).map(esc).join(' · ')}</span>
        </div>
        <div class="adm-row-actions">
          <button class="adm-ghost" type="button" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="رفع ${esc(p.title)} للأعلى">أعلى</button>
          <button class="adm-ghost" type="button" data-down="${i}" ${i === projects.length - 1 ? 'disabled' : ''} aria-label="إنزال ${esc(p.title)} للأسفل">أسفل</button>
          <button class="adm-ghost" type="button" data-edit="${i}">تعديل</button>
          <button class="adm-ghost adm-danger" type="button" data-del="${i}">حذف</button>
        </div>
      </li>`;
    }).join('')}</ol>` : '<p class="adm-empty">ما كو مشاريع بعد. اضغط «مشروع جديد» حتى تضيف أول مشروع.</p>'}`, 'projects');

  root.querySelector('[data-new]').addEventListener('click', () => showEditor(null));
  root.querySelector('.adm-list')?.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.edit) return showEditor(projects[+b.dataset.edit]);
    if (b.dataset.del) {
      const p = projects[+b.dataset.del];
      if (!confirm(`تحذف «${p.title}» نهائياً؟ الصور والفيديو المرفوعة له تنحذف ويا.`)) return;
      await api(`/api/projects/${p.id}`, { method: 'DELETE' });
      changed(); return showList('انحذف المشروع.');
    }
    if (b.dataset.up || b.dataset.down) {
      const i = +(b.dataset.up ?? b.dataset.down), j = b.dataset.up ? i - 1 : i + 1;
      const ids = projects.map(p => p.id);
      [ids[i], ids[j]] = [ids[j], ids[i]];
      await api('/api/projects/order', { method: 'POST', body: JSON.stringify({ ids }) });
      changed(); return showList();
    }
  });
  root.querySelector('h1')?.setAttribute('tabindex', '-1');
  root.querySelector('h1')?.focus();
}

function changed() { window.dispatchEvent(new Event('etn:projects-changed')); }

/* ---------- editor ---------- */
function showEditor(p) {
  const isNew = !p;
  const d = p ? JSON.parse(JSON.stringify(p)) : { title: '', titleEn: '', field: '', year: String(new Date().getFullYear()), tags: [], summary: '', description: '', cover: '', images: [], video: { src: '', poster: '' }, links: [] };
  d.video = d.video || { src: '', poster: '' };
  while (d.links.length < 3) d.links.push({ label: '', url: '' });

  frame(`
    <form class="adm-edit" novalidate>
      <header class="adm-top">
        <h1>${isNew ? 'مشروع جديد' : `تعديل: ${esc(p.title)}`}</h1>
        <div class="adm-actions">
          <button class="adm-btn" type="submit">حفظ المشروع</button>
          <button class="adm-ghost" type="button" data-cancel>رجوع بدون حفظ</button>
        </div>
      </header>
      <p class="adm-err" role="alert"></p>

      <div class="adm-grid">
        <section class="adm-card">
          <h2>المعلومات</h2>
          <label>اسم المشروع (عربي)<input name="title" value="${esc(d.title)}" maxlength="120" required></label>
          <label>الاسم بالإنكليزي (يطلع چبير على البطاقة)<input name="titleEn" value="${esc(d.titleEn)}" dir="ltr" maxlength="120"></label>
          <div class="adm-two">
            <label>المجال<input name="field" value="${esc(d.field)}" list="adm-fields" maxlength="80"></label>
            <label>السنة<input name="year" value="${esc(d.year)}" inputmode="numeric" maxlength="12"></label>
          </div>
          <datalist id="adm-fields"><option>تطبيقات موبايل</option><option>ويب</option><option>ذكاء اصطناعي</option><option>أنظمة مدمجة</option></datalist>
          <label>التقنيات المستخدمة<input name="tags" value="${esc(d.tags.join(', '))}" dir="ltr" aria-describedby="h-tags"></label>
          <small id="h-tags">افصل بينها بفاصلة، مثل: ESP32, Flutter, Firebase</small>
          <label>جملة واحدة تشرح المشروع<input name="summary" value="${esc(d.summary)}" maxlength="300" aria-describedby="h-sum"></label>
          <small id="h-sum">تظهر على بطاقة المشروع بشريط المشاريع.</small>
          <label>الشرح الكامل<textarea name="description" rows="9" maxlength="8000">${esc(d.description)}</textarea></label>
          <h2>بالإنكليزي</h2>
          <label>المجال بالإنكليزي<input name="fieldEn" value="${esc(d.fieldEn || '')}" dir="ltr" maxlength="80"></label>
          <label>الجملة بالإنكليزي<input name="summaryEn" value="${esc(d.summaryEn || '')}" dir="ltr" maxlength="300"></label>
          <label>الشرح بالإنكليزي<textarea name="descriptionEn" rows="7" dir="ltr" maxlength="8000">${esc(d.descriptionEn || '')}</textarea></label>
        </section>

        <section class="adm-card">
          <h2>الفيديو</h2>
          <div class="adm-media" data-video>${videoPreview(d.video.src)}</div>
          <div class="adm-two">
            <label class="adm-file">رفع فيديو من الجهاز<input type="file" accept="video/mp4,video/webm,video/quicktime" data-up-video></label>
            <button class="adm-ghost" type="button" data-clear-video ${d.video.src ? '' : 'hidden'}>إزالة الفيديو</button>
          </div>
          <label>أو رابط يوتيوب<input name="videoUrl" dir="ltr" value="${esc(/^https?:/.test(d.video.src) ? d.video.src : '')}" placeholder="https://youtu.be/…"></label>
          <div class="adm-progress" data-prog-video hidden><span></span></div>

          <h2>صورة الغلاف</h2>
          <div class="adm-media" data-cover>${d.cover ? `<img src="${esc(d.cover)}" alt="الغلاف">` : '<span>ما كو غلاف</span>'}</div>
          <div class="adm-two">
            <label class="adm-file">رفع صورة الغلاف<input type="file" accept="image/*" data-up-cover></label>
            <button class="adm-ghost" type="button" data-clear-cover ${d.cover ? '' : 'hidden'}>إزالة الغلاف</button>
          </div>
          <div class="adm-progress" data-prog-cover hidden><span></span></div>

          <h2>صور المشروع</h2>
          <ul class="adm-imgs" data-imgs></ul>
          <label class="adm-file">إضافة صور (تكدر تختار أكثر من وحدة)<input type="file" accept="image/*" multiple data-up-imgs></label>
          <div class="adm-progress" data-prog-imgs hidden><span></span></div>

          <h2>روابط</h2>
          ${d.links.slice(0, 3).map((l, i) => `
            <div class="adm-two">
              <label>اسم الرابط<input name="ll${i}" value="${esc(l.label)}" placeholder="GitHub" maxlength="40"></label>
              <label>الرابط<input name="lu${i}" value="${esc(l.url)}" dir="ltr" placeholder="https://"></label>
            </div>`).join('')}
        </section>
      </div>
    </form>`);

  const f = root.querySelector('form');
  const err = f.querySelector('.adm-err');
  const imgsEl = f.querySelector('[data-imgs]');
  f.title.focus();

  function drawImgs() {
    imgsEl.innerHTML = d.images.map((src, i) => `<li><img src="${esc(src)}" alt=""><button type="button" class="adm-ghost adm-danger" data-rm="${i}" aria-label="حذف الصورة ${i + 1}">حذف</button></li>`).join('');
  }
  drawImgs();
  imgsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-rm]'); if (!b) return;
    d.images.splice(+b.dataset.rm, 1); drawImgs();
  });

  const prog = (name, v) => {
    const el = f.querySelector(`[data-prog-${name}]`);
    el.hidden = v == null;
    if (v != null) el.firstElementChild.style.width = `${Math.round(v * 100)}%`;
  };
  async function doUpload(files, name) {
    err.textContent = '';
    const urls = [];
    try {
      for (let i = 0; i < files.length; i++) {
        urls.push(await upload(files[i], v => prog(name, (i + v) / files.length)));
      }
    } catch (x) { err.textContent = x.message; }
    prog(name, null);
    return urls;
  }

  f.querySelector('[data-up-video]').addEventListener('change', async e => {
    const [u] = await doUpload([...e.target.files], 'video');
    e.target.value = '';
    if (!u) return;
    d.video.src = u; f.videoUrl.value = '';
    f.querySelector('[data-video]').innerHTML = videoPreview(u);
    f.querySelector('[data-clear-video]').hidden = false;
  });
  f.videoUrl.addEventListener('change', () => {
    const v = f.videoUrl.value.trim();
    if (v) { d.video.src = v; f.querySelector('[data-video]').innerHTML = videoPreview(v); f.querySelector('[data-clear-video]').hidden = false; }
  });
  f.querySelector('[data-clear-video]').addEventListener('click', e => {
    d.video.src = ''; f.videoUrl.value = '';
    f.querySelector('[data-video]').innerHTML = videoPreview('');
    e.target.hidden = true;
  });
  f.querySelector('[data-up-cover]').addEventListener('change', async e => {
    const [u] = await doUpload([...e.target.files], 'cover');
    e.target.value = '';
    if (!u) return;
    d.cover = u;
    f.querySelector('[data-cover]').innerHTML = `<img src="${esc(u)}" alt="الغلاف">`;
    f.querySelector('[data-clear-cover]').hidden = false;
  });
  f.querySelector('[data-clear-cover]').addEventListener('click', e => {
    d.cover = ''; f.querySelector('[data-cover]').innerHTML = '<span>ما كو غلاف</span>'; e.target.hidden = true;
  });
  f.querySelector('[data-up-imgs]').addEventListener('change', async e => {
    const urls = await doUpload([...e.target.files], 'imgs');
    e.target.value = '';
    d.images.push(...urls); drawImgs();
  });

  f.querySelector('[data-cancel]').addEventListener('click', () => showList());
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (!f.title.value.trim()) { err.textContent = 'اكتب اسم المشروع.'; f.title.focus(); return; }
    const body = {
      title: f.title.value, titleEn: f.titleEn.value, field: f.field.value, year: f.year.value,
      tags: f.tags.value.split(/[,،]/).map(s => s.trim()).filter(Boolean),
      summary: f.summary.value, description: f.description.value,
      fieldEn: f.fieldEn.value, summaryEn: f.summaryEn.value, descriptionEn: f.descriptionEn.value,
      cover: d.cover, images: d.images,
      video: { src: f.videoUrl.value.trim() || d.video.src, poster: d.video.poster || '' },
      links: [0, 1, 2].map(i => ({ label: f[`ll${i}`].value, url: f[`lu${i}`].value.trim() })).filter(l => l.url),
    };
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'جاري الحفظ…';
    try {
      await api(isNew ? '/api/projects' : `/api/projects/${p.id}`, { method: isNew ? 'POST' : 'PUT', body: JSON.stringify(body) });
      changed();
      showList(isNew ? 'انضاف المشروع، وصار يبين بالموقع.' : 'انحفظت التعديلات.');
    } catch (x) {
      if (x.message !== 'auth') { err.textContent = x.message; btn.disabled = false; btn.textContent = 'حفظ المشروع'; }
    }
  });
}

function videoPreview(src) {
  if (!src) return '<span>ما كو فيديو</span>';
  const yt = String(src).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  if (yt) return `<img src="https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg" alt="فيديو يوتيوب">`;
  return `<video src="${esc(src)}" controls preload="metadata"></video>`;
}

/* ---------- site content ---------- */
const R = 'rich', T = 'text', A = 'area', U = 'url', I = 'image';
const chapter = (n, label, pics) => [label, [
  [`story.c${n}.title`, 'عنوان الجزء', T],
  [`story.c${n}.p1`, 'الفقرة الأولى', R],
  [`story.c${n}.p2`, 'الفقرة الثانية', R],
  ...(pics ? [
    [`story.c${n}.img1`, 'الصورة الأولى', I], [`story.c${n}.cap1`, 'تعليق الصورة الأولى', T],
    [`story.c${n}.img2`, 'الصورة الثانية', I], [`story.c${n}.cap2`, 'تعليق الصورة الثانية', T],
  ] : []),
]];
const SCHEMA = [
  ['الواجهة (أول شاشة)', [
    ['hero.lede', 'الجملة تحت العنوان', A],
    ['hero.button1', 'نص الزر الأزرق', T],
    ['hero.button2', 'نص الزر الثاني', T],
  ]],
  ['من نحن', [
    ['about.statement', 'الجملة الكبيرة (الكلام بين ** ** يطلع ذهبي)', R],
    ['about.p1', 'الفقرة الأولى', A],
    ['about.p2', 'الفقرة الثانية', A],
    ['about.stat1.num', 'الرقم الأول', T], ['about.stat1.label', 'وصف الرقم الأول', T],
    ['about.stat2.num', 'الرقم الثاني', T], ['about.stat2.label', 'وصف الرقم الثاني', T],
    ['about.stat3.num', 'الرقم الثالث', T], ['about.stat3.label', 'وصف الرقم الثالث', T],
    ['about.stat4.num', 'الرقم الرابع', T], ['about.stat4.label', 'وصف الرقم الرابع', T],
  ]],
  ['الحكاية: العنوان', [['story.title', 'عنوان قسم الحكاية', T], ['story.lede', 'الجملة اللي تحته', A]]],
  chapter(1, 'الحكاية: الجزء الأول', true),
  chapter(2, 'الحكاية: الجزء الثاني'),
  chapter(3, 'الحكاية: الجزء الثالث'),
  chapter(4, 'الحكاية: الجزء الرابع'),
  chapter(5, 'الحكاية: الجزء الأخير', true),
  ['باب الهوية', [
    ['door.title', 'العنوان', A],
    ['door.lede', 'الجملة', A],
    ['door.button', 'نص الزر', T],
  ]],
  ['قسم البحوث', [
    ['research.title', 'العنوان', T],
    ['research.lede', 'الجملة اللي جنبه', A],
  ]],
  ['ماذا نبني', [
    ['build.title', 'العنوان', T],
    ['build.lede', 'الجملة اللي تحته', A],
    ['build.card1.title', 'البطاقة 1: العنوان', T], ['build.card1.text', 'البطاقة 1: الشرح', A],
    ['build.card2.title', 'البطاقة 2: العنوان', T], ['build.card2.text', 'البطاقة 2: الشرح', A],
    ['build.card3.title', 'البطاقة 3: العنوان', T], ['build.card3.text', 'البطاقة 3: الشرح', A],
    ['build.card4.title', 'البطاقة 4: العنوان', T], ['build.card4.text', 'البطاقة 4: الشرح', A],
  ]],
  ['قسم المشاريع', [
    ['projects.title', 'العنوان', A],
    ['projects.lede', 'الجملة اللي جنبه', A],
  ]],
  ['قسم الفريق', [
    ['team.title', 'العنوان', A],
    ['team.lede', 'الجملة (الكلام بين ** ** يطلع ذهبي)', R],
  ]],
  ['التواصل', [
    ['contact.lede', 'الجملة', A],
    ['contact.instagram', 'رابط إنستغرام (الأيقونة)', U],
    ['contact.github', 'رابط جيت هب (الأيقونة)', U],
  ]],
  ['أسفل الموقع', [
    ['foot.text', 'السطر اللي بالنص', T],
  ]],
];

async function showContent(note = '', lang = 'ar') {
  frame(`<p class="adm-wait">جاري التحميل…</p>`, 'content');
  let saved;
  try { saved = await api('/api/content'); } catch (e) { if (e.message !== 'auth') frame(`<p class="adm-err">${esc(e.message)}</p>`, 'content'); return; }
  // defaults come from both pages, so every field starts from what the site says now
  let D = { ...(window.__etnDefaults || {}) };
  try {
    const { extractDefaults } = await import('./content.js?v=mxkhkx0g');
    const other = /identity/.test(location.pathname) ? 'index.html' : 'identity.html';
    const html = await (await fetch(other, { cache: 'no-store' })).text();
    D = { ...extractDefaults(new DOMParser().parseFromString(html, 'text/html')), ...D };
  } catch {}
  const { EN } = await import('./i18n.js?v=mxkhkx0g');
  const P = lang === 'en' ? 'en.' : '';
  const DL = lang === 'en' ? EN : D;
  const val = k => (P + k in saved ? saved[P + k] : DL[k]) ?? '';
  const mine = k => lang === 'en' ? k.startsWith('en.') : !k.startsWith('en.') && k !== 'site.url';
  // in English, only the words are edited; pictures, links and numbers are shared
  const groups = SCHEMA.map(([title, fields]) => [title, lang === 'en' ? fields.filter(([k, , type]) => type !== U && type !== I && k in EN) : fields])
    .filter(([, fields]) => fields.length);
  const field = ([k0, label, type]) => {
    const k = P + k0;
    const id = `f-${k.replace(/\./g, '-')}`;
    if (type === I) {
      const v = val(k0);
      return `<div class="adm-img-field" data-img="${k}">
        <span class="adm-lbl">${label}</span>
        <div class="adm-media adm-media-sm">${v ? `<img src="${esc(v)}" alt="">` : '<span>ما كو صورة</span>'}</div>
        <div class="adm-two">
          <label class="adm-file">تبديل الصورة<input type="file" accept="image/*" data-img-up="${k}"></label>
          <button type="button" class="adm-ghost" data-img-reset="${k}">رجّع الصورة الأصلية</button>
        </div>
        <input type="hidden" name="${k}" value="${esc(v)}">
      </div>`;
    }
    const help = type === R ? `<small id="${id}-h">حط الكلام بين ** ** حتى يطلع ذهبي وعريض، مثل: **القوة تحمل**</small>` : '';
    const input = type === T || type === U
      ? `<input id="${id}" name="${k}" value="${esc(val(k0))}" ${type === U || lang === 'en' ? 'dir="ltr"' : ''} ${type === U ? 'inputmode="url"' : ''}>`
      : `<textarea id="${id}" name="${k}" rows="${type === R ? 5 : 3}" ${lang === 'en' ? 'dir="ltr"' : ''} ${help ? `aria-describedby="${id}-h"` : ''}>${esc(val(k0))}</textarea>`;
    return `<label for="${id}">${label}${input}</label>${help}`;
  };
  frame(`
    <form class="adm-content" novalidate>
      <header class="adm-top">
        <h1>محتوى الموقع</h1>
        <div class="adm-actions">
          <button class="adm-btn" type="submit">حفظ كل التغييرات</button>
          <button class="adm-ghost adm-danger" type="button" data-reset-all>رجّع كل شي للأصل</button>
        </div>
      </header>
      <div class="adm-langs" role="group" aria-label="لغة النص اللي تعدله">
        <button type="button" data-lang="ar" aria-pressed="${lang === 'ar'}">النص العربي</button>
        <button type="button" data-lang="en" aria-pressed="${lang === 'en'}">النص الإنكليزي</button>
      </div>
      ${note ? `<p class="adm-note" role="status">${esc(note)}</p>` : ''}
      <p class="adm-err" role="alert"></p>
      ${groups.map(([title, fields], i) => `
        <details class="adm-card adm-group" ${i < 2 ? 'open' : ''}>
          <summary>${title}</summary>
          <div class="adm-group-body">${fields.map(field).join('')}</div>
        </details>`).join('')}
    </form>`, 'content');

  const f = root.querySelector('form');
  const err = f.querySelector('.adm-err');
  f.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => showContent('', b.dataset.lang)));
  f.addEventListener('change', async e => {
    const k = e.target.dataset.imgUp;
    if (!k || !e.target.files[0]) return;
    err.textContent = '';
    try {
      const url = await upload(e.target.files[0]);
      f.elements[k].value = url;
      f.querySelector(`[data-img="${k}"] .adm-media`).innerHTML = `<img src="${esc(url)}" alt="">`;
    } catch (x) { err.textContent = x.message; }
    e.target.value = '';
  });
  f.addEventListener('click', e => {
    const k = e.target.dataset.imgReset;
    if (!k) return;
    f.elements[k].value = D[k] || '';
    f.querySelector(`[data-img="${k}"] .adm-media`).innerHTML = D[k] ? `<img src="${esc(D[k])}" alt="">` : '<span>ما كو صورة</span>';
  });
  f.querySelector('[data-reset-all]').addEventListener('click', async () => {
    if (!confirm('ترجع كل نصوص وصور وروابط الموقع لشكلها الأصلي؟ المشاريع ما تتأثر.')) return;
    const keep = 'site.url' in saved ? { 'site.url': saved['site.url'] } : {};
    await api('/api/content', { method: 'PUT', body: JSON.stringify(keep) });
    window.dispatchEvent(new Event('etn:content-changed'));
    showContent('رجعت كل النصوص للأصل.', lang);
  });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    // keep what was saved for the other language, replace this one
    const out = Object.fromEntries(Object.entries(saved).filter(([k]) => !mine(k)));
    for (const [, fields] of groups) for (const [k0] of fields) {
      const v = f.elements[P + k0].value.replace(/\r/g, '').trim();
      if (v !== (DL[k0] ?? '').trim()) out[P + k0] = v;
    }
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'جاري الحفظ…';
    try {
      await api('/api/content', { method: 'PUT', body: JSON.stringify(out) });
      window.dispatchEvent(new Event('etn:content-changed'));
      showContent('انحفظ. التغييرات صارت تبين بالموقع.', lang);
    } catch (x) {
      if (x.message !== 'auth') { err.textContent = x.message; btn.disabled = false; btn.textContent = 'حفظ كل التغييرات'; }
    }
  });
}

/* ---------- QR code ---------- */
function loadQrLib() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'vendor/qrcode.js';
    s.onload = () => res(window.qrcode);
    s.onerror = () => rej(new Error('ما گدرت أحمّل مكتبة الباركود.'));
    document.head.appendChild(s);
  });
}
function qrMatrix(text) {
  const q = window.qrcode(0, 'H');
  q.addData(unescape(encodeURIComponent(text)));
  q.make();
  const n = q.getModuleCount();
  return { n, dark: (r, c) => q.isDark(r, c) };
}
// the ETN icon sits in the middle; level H correction keeps the code readable
function qrSvg(text, logo) {
  const { n, dark } = qrMatrix(text);
  const m = 4, size = n + m * 2;
  const L = logo ? Math.round(n * 0.24) | 1 : 0, l0 = (n - L) / 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!dark(r, c)) continue;
    if (logo && r >= l0 - 1 && r < l0 + L + 1 && c >= l0 - 1 && c < l0 + L + 1) continue;
    d += `M${c + m} ${r + m}h1v1h-1z`;
  }
  const icon = logo ? `<g transform="translate(${l0 + m} ${l0 + m}) scale(${L / 96})">
    <rect width="96" height="96" rx="22" fill="#2A3BA8"/>
    <path d="M26 72 48 32 70 72" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="48" cy="15" r="6" fill="#E8B04A"/></g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#14173D"/>${icon}</svg>`;
}
function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function svgToPng(svg, px) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = px;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, px, px);
      c.toBlob(b => b ? res(b) : rej(new Error('فشل إنشاء الصورة.')), 'image/png');
    };
    img.onerror = () => rej(new Error('فشل إنشاء الصورة.'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

async function showQR(note = '') {
  frame(`<p class="adm-wait">جاري التحميل…</p>`, 'qr');
  let saved;
  try { [saved] = await Promise.all([api('/api/content'), loadQrLib()]); }
  catch (e) { if (e.message !== 'auth') frame(`<p class="adm-err">${esc(e.message)}</p>`, 'qr'); return; }
  const url0 = saved['site.url'] || location.origin + '/';
  frame(`
    <header class="adm-top"><h1>باركود الموقع</h1></header>
    ${note ? `<p class="adm-note" role="status">${esc(note)}</p>` : ''}
    <div class="adm-grid">
      <section class="adm-card">
        <label for="qr-url">رابط الموقع اللي يفتحه الباركود<input id="qr-url" dir="ltr" inputmode="url" value="${esc(url0)}" aria-describedby="qr-h"></label>
        <small id="qr-h">من تنشرون الموقع على دومين حقيقي، اكتبه هنا واضغط «حفظ الرابط».</small>
        <p class="adm-warn" data-local hidden>هذا رابط محلي يشتغل بس على نفس الشبكة. بعد النشر بدّله بالرابط الحقيقي.</p>
        <label class="adm-check"><input type="checkbox" id="qr-logo" checked> شعار ETN بنص الباركود</label>
        <div class="adm-actions">
          <button class="adm-btn" type="button" data-save>حفظ الرابط</button>
          <button class="adm-ghost" type="button" data-png>تنزيل PNG</button>
          <button class="adm-ghost" type="button" data-svg>تنزيل SVG</button>
        </div>
        <p class="adm-err" role="alert"></p>
      </section>
      <section class="adm-card adm-qr">
        <div class="adm-qr-box" data-qr></div>
        <p class="adm-qr-url" dir="ltr" data-qr-url></p>
      </section>
    </div>`, 'qr');

  const input = root.querySelector('#qr-url'), logo = root.querySelector('#qr-logo');
  const box = root.querySelector('[data-qr]'), err = root.querySelector('.adm-err');
  let svg = '';
  const draw = () => {
    const u = input.value.trim();
    err.textContent = '';
    root.querySelector('[data-local]').hidden = !/localhost|127\.0\.0\.1|192\.168\.|10\.\d/.test(u);
    if (!u) { box.innerHTML = ''; svg = ''; return; }
    try { svg = qrSvg(u, logo.checked); box.innerHTML = svg; root.querySelector('[data-qr-url]').textContent = u; }
    catch { err.textContent = 'الرابط طويل كلش على الباركود.'; }
  };
  input.addEventListener('input', draw);
  logo.addEventListener('change', draw);
  draw();
  root.querySelector('[data-svg]').addEventListener('click', () => svg && download('etn-qr.svg', new Blob([svg], { type: 'image/svg+xml' })));
  root.querySelector('[data-png]').addEventListener('click', async () => {
    if (!svg) return;
    try { download('etn-qr.png', await svgToPng(svg, 2048)); } catch (x) { err.textContent = x.message; }
  });
  root.querySelector('[data-save]').addEventListener('click', async () => {
    const u = input.value.trim();
    if (!/^https?:\/\//i.test(u)) { err.textContent = 'الرابط لازم يبدي بـ https:// أو http://'; return; }
    await api('/api/content', { method: 'PUT', body: JSON.stringify({ ...saved, 'site.url': u }) });
    showQR('انحفظ الرابط.');
  });
}


/* ---------- team members ---------- */
async function showTeam(note = '') {
  frame(`<p class="adm-wait">جاري التحميل…</p>`, 'team');
  let ms;
  try { ms = await api('/api/team'); } catch (e) { if (e.message !== 'auth') frame(`<p class="adm-err">${esc(e.message)}</p>`, 'team'); return; }
  const blank = () => ({ name: '', nameEn: '', role: '', roleEn: '', link: '', photo: '' });
  const draw = () => {
    frame(`
      <form class="adm-team" novalidate>
        <header class="adm-top">
          <h1>أعضاء الفريق <span class="adm-count">${ms.length}</span></h1>
          <div class="adm-actions">
            <button class="adm-btn" type="submit">حفظ الفريق</button>
            <button class="adm-ghost" type="button" data-add ${ms.length >= 12 ? 'disabled' : ''}>إضافة عضو</button>
          </div>
        </header>
        ${note ? `<p class="adm-note" role="status">${esc(note)}</p>` : ''}
        <p class="adm-hint">أول خمس أعضاء يطلعون كنجوم بقسم الفريق، ومن الزائر يأشر على نجمة يبين الاسم والدور.</p>
        <p class="adm-err" role="alert"></p>
        ${ms.length ? `<ol class="adm-members">${ms.map((m, i) => `
          <li class="adm-card adm-member" data-i="${i}">
            <div class="adm-member-pic">${m.photo ? `<img src="${esc(m.photo)}" alt="">` : '<span>بدون صورة</span>'}</div>
            <div class="adm-member-fields">
              <div class="adm-two">
                <label>الاسم<input name="name" value="${esc(m.name)}" maxlength="80"></label>
                <label>الاسم بالإنكليزي<input name="nameEn" value="${esc(m.nameEn)}" dir="ltr" maxlength="80"></label>
              </div>
              <div class="adm-two">
                <label>الدور (مثلاً: مبرمج تطبيقات)<input name="role" value="${esc(m.role)}" maxlength="80"></label>
                <label>الدور بالإنكليزي<input name="roleEn" value="${esc(m.roleEn)}" dir="ltr" maxlength="80"></label>
              </div>
              <label>رابط حسابه (جيت هب أو إنستغرام)<input name="link" value="${esc(m.link)}" dir="ltr" inputmode="url" placeholder="https://"></label>
              <div class="adm-row-actions">
                <label class="adm-file">صورة العضو<input type="file" accept="image/*" data-photo="${i}"></label>
                ${m.photo ? `<button type="button" class="adm-ghost" data-nophoto="${i}">شيل الصورة</button>` : ''}
                <button type="button" class="adm-ghost" data-up="${i}" ${i === 0 ? 'disabled' : ''}>أعلى</button>
                <button type="button" class="adm-ghost" data-down="${i}" ${i === ms.length - 1 ? 'disabled' : ''}>أسفل</button>
                <button type="button" class="adm-ghost adm-danger" data-del="${i}">حذف</button>
              </div>
            </div>
          </li>`).join('')}</ol>` : '<p class="adm-empty">ما كو أعضاء بعد. اضغط «إضافة عضو».</p>'}
      </form>`, 'team');
    const f = root.querySelector('form');
    const err = f.querySelector('.adm-err');
    const sync = () => f.querySelectorAll('.adm-member').forEach(li => {
      const m = ms[+li.dataset.i];
      for (const k of ['name', 'nameEn', 'role', 'roleEn', 'link']) m[k] = li.querySelector(`[name="${k}"]`).value;
    });
    f.querySelector('[data-add]').addEventListener('click', () => { sync(); ms.push(blank()); note = ''; draw(); root.querySelector('.adm-member:last-child [name="name"]')?.focus(); });
    f.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.del) { sync(); if (!confirm('تحذف هذا العضو؟')) return; ms.splice(+d.del, 1); draw(); }
      else if (d.up || d.down) { sync(); const i = +(d.up ?? d.down), j = d.up ? i - 1 : i + 1; [ms[i], ms[j]] = [ms[j], ms[i]]; draw(); }
      else if (d.nophoto) { sync(); ms[+d.nophoto].photo = ''; draw(); }
    });
    f.addEventListener('change', async e => {
      const i = e.target.dataset.photo;
      if (i == null || !e.target.files[0]) return;
      sync();
      try { ms[+i].photo = await upload(e.target.files[0]); draw(); } catch (x) { err.textContent = x.message; }
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      sync();
      const bad = ms.findIndex(m => !m.name.trim());
      if (bad >= 0) { err.textContent = `اكتب اسم العضو رقم ${bad + 1}، أو احذفه.`; return; }
      try {
        ms = await api('/api/team', { method: 'PUT', body: JSON.stringify(ms) });
        window.dispatchEvent(new Event('etn:team-changed'));
        note = 'انحفظ الفريق، وصار يبين بالصفحة الرئيسية.';
        draw();
      } catch (x) { if (x.message !== 'auth') err.textContent = x.message; }
    });
  };
  draw();
}


/* ---------------------------------------------------------------- research papers */
async function showResearch(note = '') {
  frame(`<p class="adm-wait">جاري التحميل…</p>`, 'research');
  let rs;
  try { rs = await api('/api/research'); } catch (e) { if (e.message !== 'auth') frame(`<p class="adm-err">${esc(e.message)}</p>`, 'research'); return; }
  const blank = () => ({ title: '', titleEn: '', authors: '', venue: '', venueEn: '', year: String(new Date().getFullYear()), field: '', fieldEn: '', abstract: '', abstractEn: '', file: '', link: '' });
  const F = ['title', 'titleEn', 'authors', 'venue', 'venueEn', 'year', 'field', 'fieldEn', 'abstract', 'abstractEn', 'link'];
  const draw = () => {
    frame(`
      <form class="adm-research" novalidate>
        <header class="adm-top">
          <h1>البحوث العلمية <span class="adm-count">${rs.length}</span></h1>
          <div class="adm-actions">
            <button class="adm-btn" type="submit">حفظ البحوث</button>
            <button class="adm-ghost" type="button" data-add>إضافة بحث</button>
          </div>
        </header>
        ${note ? `<p class="adm-note" role="status">${esc(note)}</p>` : ''}
        <p class="adm-hint">كل بحث يطلع بقسم «البحوث العلمية» بالصفحة الرئيسية. ارفع ملف الـ PDF أو حط رابط البحث (مجلة، مؤتمر، Google Scholar).</p>
        <p class="adm-err" role="alert"></p>
        ${rs.length ? `<ol class="adm-members">${rs.map((r, i) => `
          <li class="adm-card adm-paper" data-i="${i}">
            <div class="adm-two">
              <label>عنوان البحث<input name="title" value="${esc(r.title)}" maxlength="300"></label>
              <label>العنوان بالإنكليزي<input name="titleEn" value="${esc(r.titleEn)}" dir="ltr" maxlength="300"></label>
            </div>
            <div class="adm-two">
              <label>الباحثين<input name="authors" value="${esc(r.authors)}" maxlength="300" placeholder="مثلاً: أحمد علي، سارة حسن"></label>
              <label>السنة<input name="year" value="${esc(r.year)}" inputmode="numeric" maxlength="12"></label>
            </div>
            <div class="adm-two">
              <label>المجلة أو المؤتمر<input name="venue" value="${esc(r.venue)}" maxlength="200"></label>
              <label>المجلة بالإنكليزي<input name="venueEn" value="${esc(r.venueEn)}" dir="ltr" maxlength="200"></label>
            </div>
            <div class="adm-two">
              <label>المجال<input name="field" value="${esc(r.field)}" maxlength="80"></label>
              <label>المجال بالإنكليزي<input name="fieldEn" value="${esc(r.fieldEn)}" dir="ltr" maxlength="80"></label>
            </div>
            <label>الملخص<textarea name="abstract" rows="4" maxlength="4000">${esc(r.abstract)}</textarea></label>
            <label>الملخص بالإنكليزي<textarea name="abstractEn" rows="4" dir="ltr" maxlength="4000">${esc(r.abstractEn)}</textarea></label>
            <label>رابط البحث<input name="link" value="${esc(r.link)}" dir="ltr" inputmode="url" placeholder="https://"></label>
            <div class="adm-row-actions">
              <label class="adm-file">ملف البحث PDF<input type="file" accept="application/pdf" data-pdf="${i}"></label>
              ${r.file ? `<a class="adm-ghost adm-linkbtn" href="${esc(r.file)}" target="_blank" rel="noopener">شوف الملف</a><button type="button" class="adm-ghost" data-nofile="${i}">شيل الملف</button>` : ''}
              <button type="button" class="adm-ghost" data-up="${i}" ${i === 0 ? 'disabled' : ''}>أعلى</button>
              <button type="button" class="adm-ghost" data-down="${i}" ${i === rs.length - 1 ? 'disabled' : ''}>أسفل</button>
              <button type="button" class="adm-ghost adm-danger" data-del="${i}">حذف</button>
            </div>
            <div class="adm-progress" data-prog="${i}" hidden><span></span></div>
          </li>`).join('')}</ol>` : '<p class="adm-empty">ما كو بحوث بعد. اضغط «إضافة بحث».</p>'}
      </form>`, 'research');
    const f = root.querySelector('form');
    const err = f.querySelector('.adm-err');
    const sync = () => f.querySelectorAll('.adm-paper').forEach(li => { const r = rs[+li.dataset.i]; for (const k of F) r[k] = li.querySelector(`[name="${k}"]`).value; });
    f.querySelector('[data-add]').addEventListener('click', () => { sync(); rs.push(blank()); note = ''; draw(); root.querySelector('.adm-paper:last-child [name="title"]')?.focus(); });
    f.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.del) { sync(); if (!confirm('تحذف هذا البحث؟')) return; rs.splice(+d.del, 1); draw(); }
      else if (d.up || d.down) { sync(); const i = +(d.up ?? d.down), j = d.up ? i - 1 : i + 1; [rs[i], rs[j]] = [rs[j], rs[i]]; draw(); }
      else if (d.nofile) { sync(); rs[+d.nofile].file = ''; draw(); }
    });
    f.addEventListener('change', async e => {
      const i = e.target.dataset.pdf;
      if (i == null || !e.target.files[0]) return;
      sync();
      const bar = f.querySelector(`[data-prog="${i}"]`);
      bar.hidden = false;
      try { rs[+i].file = await upload(e.target.files[0], v => { bar.firstElementChild.style.width = `${Math.round(v * 100)}%`; }); draw(); }
      catch (x) { err.textContent = x.message; bar.hidden = true; }
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      sync();
      const bad = rs.findIndex(r => !r.title.trim() && !r.titleEn.trim());
      if (bad >= 0) { err.textContent = `اكتب عنوان البحث رقم ${bad + 1}، أو احذفه.`; return; }
      try {
        rs = await api('/api/research', { method: 'PUT', body: JSON.stringify(rs) });
        window.dispatchEvent(new Event('etn:research-changed'));
        note = 'انحفظت البحوث، وصارت تبين بالموقع.';
        draw();
      } catch (x) { if (x.message !== 'auth') err.textContent = x.message; }
    });
  };
  draw();
}
