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

// ارتفاع إطار الملصق (العرض ثابت 1131)، ويتكيّف مع نسبة الملصقات المرفوعة بعد قصّ هوامشها البيضاء
let PH = 800;
function setPosterRatio(r) {
  PH = Math.round(1131 / Math.min(2.4, Math.max(1.1, r || 1131 / 800)));
  document.documentElement.style.setProperty('--ph', PH + 'px');
}
/* يقصّ الهوامش البيضاء حول صورة الملصق، ويعيد الصورة المقصوصة ونسبة عرضها إلى ارتفاعها */
const TRIM = {};
function trimImage(src) {
  if (!src) return Promise.resolve(null);
  if (TRIM[src]) return TRIM[src];
  return TRIM[src] = new Promise(res => {
    const im = new Image();
    im.onload = () => {
      try {
        const W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 500 / W), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data, ink = (i) => d[i] < 238 || d[i + 1] < 238 || d[i + 2] < 238;
        const rowInk = y => { let n = 0; for (let i = 0; i < w; i++) if (ink((y * w + i) * 4)) n++; return n > w * .004; };
        const colInk = xx => { let n = 0; for (let j = 0; j < h; j++) if (ink((j * w + xx) * 4)) n++; return n > h * .004; };
        let t = 0, b = h - 1, l = 0, r = w - 1;
        while (t < b && !rowInk(t)) t++; while (b > t && !rowInk(b)) b--;
        while (l < r && !colInk(l)) l++; while (r > l && !colInk(r)) r--;
        const m = 2; t = Math.max(0, t - m); l = Math.max(0, l - m); b = Math.min(h - 1, b + m); r = Math.min(w - 1, r + m);
        const cw = (r - l + 1) / k, ch = (b - t + 1) / k;
        if (cw < W * .5 || ch < H * .3 || (cw > W * .97 && ch > H * .97)) return res({ src, ratio: W / H });
        const o = document.createElement('canvas'); o.width = Math.round(cw); o.height = Math.round(ch);
        o.getContext('2d').drawImage(im, l / k, t / k, cw, ch, 0, 0, o.width, o.height);
        res({ src: o.toDataURL('image/jpeg', .9), ratio: cw / ch });
      } catch (e) { res({ src, ratio: im.naturalWidth / im.naturalHeight }); }
    };
    im.onerror = () => res(null);
    im.src = src;
  });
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
    el.style.height = ((el.classList.contains('fixed') ? PH : p.offsetHeight) * s) + 'px';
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

/* حفظ الحقوق: سطر صغير أسفل صفحات الجوال (الرفع، والتحكيم، والتصويت). القاعة تعرضه في شريطها السفلي */
(function () {
  const txt = 'جميع الحقوق محفوظة © 2026 لـ \u2068bmaljohani\u2069 و \u2068saaharbi\u2069، ولا يجوز النسخ أو إعادة الاستخدام دون إذن كتابي.';
  try { console.info('%c' + txt, 'color:#84F3C2'); } catch (e) {}
  const add = () => {
    if (document.getElementById('wall') || document.getElementById('hkRights')) return;
    const f = document.createElement('footer'); f.id = 'hkRights'; f.textContent = txt;
    f.style.cssText = 'text-align:center;font-size:11.5px;line-height:1.8;color:#6c7d93;padding:18px 16px 26px;opacity:.9';
    document.body.appendChild(f);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* =====================================================================
   وضع «التصفح فقط» + حماية الواجهة من الحفظ والنسخ
   لإعادة المنصة للعمل الكامل: اجعلي BROWSE_ONLY = false
   ===================================================================== */
const BROWSE_ONLY = false;
(function () {
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const closedPages = ['submit.html', 'vote.html', 'judge.html'];

  const css = document.createElement('style');
  css.textContent =
    'body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    'input,textarea,[contenteditable]{-webkit-user-select:text;user-select:text}' +
    'img{-webkit-user-drag:none}' +
    '@media print{body{display:none!important}}' +
    '.bo-wrap{min-height:100vh;display:grid;place-items:center;padding:24px;background:#010834;color:#EEF4F1;font-family:"Tosh A",system-ui,sans-serif;text-align:center}' +
    '.bo-card{max-width:520px;border:1px solid rgba(132,243,194,.35);border-radius:20px;padding:34px 26px;background:rgba(255,255,255,.03)}' +
    '.bo-card h1{font-size:26px;margin:0 0 10px;color:#fff}.bo-card p{color:#C9D6DE;line-height:1.9;margin:0 0 22px}' +
    '.bo-card a{display:inline-block;background:#84F3C2;color:#010834;text-decoration:none;font-weight:700;padding:12px 26px;border-radius:999px}' +
    '.bo-tag{display:inline-block;font-size:13px;color:#84F3C2;border:1px solid rgba(132,243,194,.4);border-radius:999px;padding:3px 14px;margin-bottom:16px}';
  document.head.appendChild(css);

  // منع الزر الأيمن، واختصارات الحفظ وعرض المصدر والطباعة وأدوات المطوّر، وسحب الصور
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase(), c = e.ctrlKey || e.metaKey;
    if ((c && ['s', 'u', 'p'].includes(k)) || (c && e.shiftKey && ['i', 'j', 'c'].includes(k)) ||
        (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(k)) || k === 'f12') {
      e.preventDefault(); e.stopPropagation();
    }
  }, true);
  document.addEventListener('dragstart', e => { if (e.target && e.target.tagName === 'IMG') e.preventDefault(); });

  if (!BROWSE_ONLY) return;

  const apply = () => {
    // صفحات الإدخال والتصويت والتحكيم: رسالة إغلاق بدل المحتوى
    if (closedPages.includes(page)) {
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;overflow:auto';
      ov.innerHTML =
        '<div class="bo-wrap"><div class="bo-card"><span class="bo-tag">للتصفح فقط</span>' +
        '<h1>اختُتم هاكاثون النمذجة الرياضية</h1>' +
        '<p>أُغلق الإدخال والتحكيم والتصويت. ويسعدنا أن تتجوّلوا في الملصقات العلمية للفرق الخمس كما عُرضت يوم الهاكاثون.</p>' +
        '<a href="index.html">تصفّح المعرض</a></div></div>';
      document.body.appendChild(ov);
      document.documentElement.style.overflow = 'hidden';
      return;
    }
    // صفحة المعرض: إخفاء أزرار التصويت وإدخال المجموعات والإدارة
    // رابط الإدارة الخاص: index.html?admin يُظهر الأزرار للمشرفة فقط
    if (page === 'index.html' && !/(^|[?&#])admin\b/.test(location.search + location.hash)) {
      document.querySelectorAll('button,a').forEach(el => {
        const on = el.getAttribute('onclick') || '', href = el.getAttribute('href') || '';
        if (/openVotes|openAdmin/.test(on) || /submit\.html|vote\.html|judge\.html/.test(href)) el.style.display = 'none';
      });
      ['openVotes', 'openAdmin'].forEach(f => { try { window[f] = function () {}; } catch (e) {} });
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();
