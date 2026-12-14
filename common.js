// دوال مشتركة بين صفحة العرض وصفحة الإدخال
const $ = id => document.getElementById(id);
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COLORS = ['#7c5cff', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6', '#6366f1'];

const API = {
  async get(path) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY }, cache: 'no-store' });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async rpc(fn, body) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const t = await r.text();
    if (!r.ok) { let m = t; try { m = JSON.parse(t).message || t; } catch (e) {} throw new Error(m); }
    return t ? JSON.parse(t) : null;
  }
};

function hasContent(t) { return !!(t && (t.image || (t.title && t.title.trim()))); }

function posterHTML(t, settings) {
  const ev = settings ? settings.title : '';
  const sub = settings ? settings.sub : '';
  if (t.image) return `<div class="poster img" style="--c:${esc(t.color)}"><img src="${t.image}" alt="${esc(t.title)}"></div>`;
  if (!hasContent(t)) return `<div class="poster empty" style="--c:${esc(t.color)}"><b>${t.team_no}</b>بانتظار إدخال المجموعة</div>`;
  const sec = (h, v) => v ? `<div class="sec"><h4>${h}</h4><p>${esc(v)}</p></div>` : '';
  const chips = t.tech ? `<div class="sec"><h4>الأدوات والتقنيات</h4><div class="chips">${t.tech.split(/[،,]/).map(x => x.trim()).filter(Boolean).map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div></div>` : '';
  return `<div class="poster" style="--c:${esc(t.color)}">
    <div class="p-head"><div class="ev">${esc(ev)}، المجموعة ${t.team_no}</div>
      <h2>${esc(t.title || 'عنوان المشروع')}</h2>
      <div class="team">${esc(t.team)}${t.members ? '<br>' + esc(t.members) : ''}</div></div>
    <div class="p-body">${sec('المشكلة', t.problem)}${sec('الحل المقترح', t.solution)}${chips}${sec('الأثر المتوقع', t.impact)}</div>
    <div class="p-foot"><span>${t.supervisor ? 'إشراف: ' + esc(t.supervisor) : ''}</span><span>${esc(sub)}</span></div></div>`;
}

// بوستر مصغّر ليناسب عرض الحاوية (fixed = بارتفاع الصفحة A الثابت)
function scaledPoster(t, settings, fixed) { return `<div class="pfit${fixed ? ' fixed' : ''}">${posterHTML(t, settings)}</div>`; }
function fitAll(root) {
  (root || document).querySelectorAll('.pfit').forEach(el => {
    const p = el.firstElementChild; if (!p) return;
    /* إطارات القاعة يحدد مقاسها المتغير --s، فلا تُثبَّت لها أبعاد هنا (كانت تكبر وتتداخل بعد تغيير حجم النافذة) */
    if (el.closest('.frame')) { el.style.height = ''; p.style.transform = ''; return; }
    const s = Math.min(1.25, el.clientWidth / 1131);
    p.style.transform = `scale(${s})`;
    el.style.height = ((el.classList.contains('fixed') ? 800 : p.offsetHeight) * s) + 'px';
  });
}
function fitSoon(root) { requestAnimationFrame(() => fitAll(root)); setTimeout(() => fitAll(root), 400); }
addEventListener('resize', () => fitAll());

function toast(m, bad) {
  const t = $('toast'); t.textContent = m; t.className = 'toast' + (bad ? ' bad' : '');
  t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', 3200);
}

// ضغط الصورة قبل الرفع (أقصى بُعد 1600 بكسل)
function compressImage(file, max = 1600, q = 0.8) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('تعذّر قراءة الصورة'));
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', q));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
