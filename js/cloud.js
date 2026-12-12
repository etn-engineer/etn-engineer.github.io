// The admin panel on the published site (GitHub Pages): no server there, so every save
// is written straight into the site's GitHub repository, and Pages republishes it in about a minute.
const meta = n => document.querySelector(`meta[name="${n}"]`)?.content || '';
export const REPO = meta('etn-repo');           // "owner/name", written by export-static.js
const ADMIN_HASH = meta('etn-admin');           // sha-256 of "user:password"
const GH = 'https://api.github.com';
const TOKEN_KEY = 'etn-gh-token';

export const hasToken = () => !!localStorage.getItem(TOKEN_KEY);
export const forgetToken = () => localStorage.removeItem(TOKEN_KEY);
const tok = () => localStorage.getItem(TOKEN_KEY) || '';

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const toB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));

async function gh(path, opts = {}, token = tok()) {
  const r = await fetch(GH + path, { ...opts, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, ...(opts.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(ghError(r.status, data)); e.status = r.status; throw e; }
  return data;
}
function ghError(status, data) {
  if (status === 401) return 'رمز جيت هب غير صالح أو انتهت صلاحيته.';
  if (status === 403) return 'الرمز ما عنده صلاحية الكتابة على المستودع.';
  if (status === 404) return 'ما لگيت المستودع. تأكد إن الرمز إله صلاحية على ' + REPO + '.';
  if (status === 422 && /too large|size/i.test(data.message || '')) return 'الملف أكبر من المسموح بجيت هب.';
  return data.message ? `جيت هب: ${data.message}` : 'صار خطأ بالاتصال بجيت هب.';
}

// sign in: the team's name and password, then (once per device) a GitHub token that can write to the repository
export async function login(user, password, newToken) {
  if (ADMIN_HASH && await sha256(`${user}:${password}`) !== ADMIN_HASH) throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة.');
  const t = (newToken || tok()).trim();
  if (!t) throw new Error('اكتب رمز جيت هب.');
  const repo = await gh(`/repos/${REPO}`, {}, t);
  if (!repo.permissions || !repo.permissions.push) throw new Error('الرمز ما عنده صلاحية الكتابة على المستودع.');
  localStorage.setItem(TOKEN_KEY, t);
  return true;
}

async function readFile(path) {
  try {
    const f = await gh(`/repos/${REPO}/contents/${path}?ref=main&t=${Date.now()}`);
    return { data: JSON.parse(fromB64(f.content)), sha: f.sha };
  } catch (e) { if (e.status === 404) return { data: null, sha: undefined }; throw e; }
}
async function writeFile(path, data, message) {
  const body = toB64(new TextEncoder().encode(JSON.stringify(data, null, 2)));
  for (let attempt = 0; attempt < 2; attempt++) {
    const { sha } = await readFile(path);
    try { return await gh(`/repos/${REPO}/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content: body, sha, branch: 'main' }) }); }
    catch (e) { if (e.status !== 409 || attempt) throw e; }
  }
}
const read = async (name, empty) => (await readFile(`data/${name}.json`)).data ?? empty;
const write = (name, data, msg) => writeFile(`data/${name}.json`, data, msg);

const rid = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2, '0')).join('');
function cleanProject(b, old = {}) {
  return { ...b, id: old.id || rid(), createdAt: old.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
}

// the same routes the server answers, done against the repository
export async function api(path, opts = {}) {
  const method = (opts.method || 'GET').toUpperCase();
  const body = opts.body ? JSON.parse(opts.body) : null;
  const parts = path.split('?')[0].split('/').filter(Boolean); // ['api', name, id]
  const name = parts[1];
  if (name === 'logout') return { ok: true };
  if (['content', 'team', 'research'].includes(name)) {
    if (method === 'GET') return read(name, name === 'content' ? {} : []);
    await write(name, body, `Update ${name} from the admin panel`);
    return body;
  }
  if (name === 'projects') {
    const list = await read('projects', []);
    if (method === 'GET') return list;
    if (method === 'POST' && parts[2] === 'order') {
      const map = new Map(list.map(p => [p.id, p]));
      const next = (body.ids || []).map(id => map.get(id)).filter(Boolean);
      for (const p of list) if (!next.includes(p)) next.push(p);
      await write('projects', next, 'Reorder projects');
      return next;
    }
    if (method === 'POST') { const p = cleanProject(body); list.unshift(p); await write('projects', list, `Add project: ${p.title}`); return p; }
    const i = list.findIndex(p => p.id === parts[2]);
    if (i < 0) throw new Error('المشروع غير موجود.');
    if (method === 'PUT') { list[i] = cleanProject(body, list[i]); await write('projects', list, `Edit project: ${list[i].title}`); return list[i]; }
    if (method === 'DELETE') { const [p] = list.splice(i, 1); await write('projects', list, `Delete project: ${p.title}`); return { ok: true }; }
  }
  throw new Error('هاي العملية تحتاج نسخة السيرفر.');
}

const MAX = 45 * 1024 * 1024;
export function upload(file, onProgress) {
  return new Promise((resolve, reject) => {
    if (file.size > MAX) return reject(new Error('الملف أكبر من 45 ميغا. للفيديوهات الكبيرة ارفعها على يوتيوب وحط الرابط.'));
    const ext = (file.name.match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase();
    const name = `uploads/${Date.now().toString(36)}-${rid().slice(0, 8)}${ext}`;
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('ما گدرت أقرا الملف.'));
    fr.onload = () => {
      const content = String(fr.result).split(',')[1];
      const x = new XMLHttpRequest();
      x.open('PUT', `${GH}/repos/${REPO}/contents/${name}`);
      x.setRequestHeader('Authorization', `Bearer ${tok()}`);
      x.setRequestHeader('Accept', 'application/vnd.github+json');
      x.upload.onprogress = e => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
      x.onload = () => {
        let d = {}; try { d = JSON.parse(x.responseText); } catch {}
        x.status < 300 ? resolve(name) : reject(new Error(ghError(x.status, d)));
      };
      x.onerror = () => reject(new Error('انقطع الاتصال أثناء الرفع.'));
      x.send(JSON.stringify({ message: `Upload ${file.name}`, content, branch: 'main' }));
    };
    fr.readAsDataURL(file);
  });
}

// new uploads are not on the published site until Pages rebuilds, so the panel previews them from the repository
export const preview = u => (typeof u === 'string' && u.startsWith('uploads/')) ? `https://raw.githubusercontent.com/${REPO}/main/${u}` : u;
