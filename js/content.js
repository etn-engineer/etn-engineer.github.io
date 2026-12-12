// Editable site content: texts, links and pictures tagged in the pages and changed from the admin panel.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const rich = v => esc(v).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
const unent = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const tidy = s => s.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/[ \t]+/g, ' ').trim();
const toRich = el => tidy(unent(el.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<\/?strong>/gi, '**').replace(/<[^>]+>/g, '')));
const toText = el => tidy(unent(el.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')));
export const safeHref = v => /^(https?:|mailto:|tel:|#|\/)/i.test(v) ? v : '';

// what a page says before any edits: the admin panel starts from these
export function extractDefaults(doc) {
  const D = {};
  const q = sel => [...doc.querySelectorAll(sel)];
  q('[data-c]').forEach(el => { D[el.dataset.c] ??= el.hasAttribute('data-rich') ? toRich(el) : toText(el); });
  q('[data-href]').forEach(el => { D[el.dataset.href] ??= el.getAttribute('href') || ''; });
  q('[data-src]').forEach(el => { D[el.dataset.src] ??= el.getAttribute('src'); });
  return D;
}

export function applyContent(c, D, lang = 'ar', EN = {}, doc = document) {
  const get = k => (k in c ? c[k] : D[k]) ?? '';
  const txt = k => lang === 'en' ? (c['en.' + k] ?? EN[k] ?? get(k)) : get(k);
  doc.querySelectorAll('[data-c]').forEach(el => {
    const v = txt(el.dataset.c);
    el.innerHTML = el.hasAttribute('data-rich') ? rich(v) : esc(v).replace(/\n/g, '<br>');
    if (el.hasAttribute('data-count')) el.dataset.count = parseInt(v, 10) || 0;
  });
  doc.querySelectorAll('[data-href]').forEach(el => {
    const v = get(el.dataset.href).trim();
    el.setAttribute('href', safeHref(v) || '#');
    el.toggleAttribute('hidden', !v);
  });
  doc.querySelectorAll('[data-src]').forEach(el => { const v = get(el.dataset.src); if (v && safeHref(v)) el.src = v; });
  doc.querySelectorAll('[data-alt]').forEach(el => { el.alt = txt(el.dataset.alt); });
}
