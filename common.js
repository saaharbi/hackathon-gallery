// دوال مشتركة بين صفحة العرض وصفحة الإدخال
const $ = id => document.getElementById(id);
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COLORS = ['#84F3C2', '#3DD9C1', '#5B8CFF', '#2BB3F0', '#00A88F', '#9AB8FF', '#5FE3A1', '#7FD3F7'];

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

const isAr = s => /[\u0600-\u06FF]/.test(s || '');
const dirOf = s => isAr(s) ? 'rtl' : 'ltr';
function hasContent(t) { return !!(t && (t.image || (t.title && t.title.trim()))); }
// البوستر الرقمي: نسخة من قالب A1 الرسمي (Mathematical Modeling Hackathon)
function posterHTML(t, settings) {
  if (t.image) return `<div class="poster img"><img src="${t.image}" alt="${esc(t.title)}"></div>`;
  const head = title => `<div class="tp-head"><img class="tp-logo" src="assets/logo-white.png" alt="Taibah University"><div class="tp-brand">MATHEMATICAL MODELING HACKATHON</div>${title}</div>`;
  if (!hasContent(t)) return `<div class="poster empty">${head(`<h2>Group ${String(t.team_no).padStart(2, '0')}</h2>`)}<div class="tp-wait"><b>${String(t.team_no).padStart(2, '0')}</b>بانتظار إدخال المجموعة</div></div>`;
  const P = v => `<p dir="${dirOf(v)}">${esc(v)}</p>`;
  const sec = (h, v) => v ? `<section class="sec"><h4>${h}</h4>${P(v)}</section>` : '';
  const model = t.model || t.solution, concl = t.conclusion || t.impact;
  const fig = t.figure ? `<div class="tp-fig"><img src="${t.figure}" alt="Figure"></div>` : '';
  const team = [t.team && `<span><b>Team:</b> <bdi>${esc(t.team)}</bdi></span>`, t.members && `<span><b>Members:</b> <bdi>${esc(t.members)}</bdi></span>`, t.supervisor && `<span><b>Supervisor:</b> <bdi>${esc(t.supervisor)}</bdi></span>`].filter(Boolean).join('');
  return `<div class="poster">
    ${head(`<h2 dir="${dirOf(t.title)}">${esc(t.title)}</h2>`)}
    <div class="tp-team">${team}</div>
    ${t.takeaway ? `<div class="tp-key"><div class="lbl">KEY FINDING</div>${P(t.takeaway)}</div>` : ''}
    <div class="tp-grid">
      <div class="col">${sec('Problem and Objective', t.problem)}${sec('Mathematical Model', model)}${sec('Conclusion and Limitations', concl)}</div>
      <div class="col">${sec('Data and Assumptions', t.data)}${sec('Results and Validation', t.results)}${fig}</div>
    </div>
    ${t.refs ? `<div class="tp-refs"><h4>References</h4>${P(t.refs)}</div>` : ''}
    <div class="tp-foot">College of Science in Yanbu<span>/</span>Department of Mathematics and Statistics</div>
  </div>`;
}

// بوستر مصغّر ليناسب عرض الحاوية (fixed = بارتفاع الصفحة A الثابت)
function scaledPoster(t, settings, fixed) { return `<div class="pfit${fixed ? ' fixed' : ''}">${posterHTML(t, settings)}</div>`; }
function fitAll(root) {
  (root || document).querySelectorAll('.pfit').forEach(el => {
    const p = el.firstElementChild; if (!p) return;
    const s = Math.min(1.25, el.clientWidth / 800);
    p.style.transform = `scale(${s})`;
    el.style.height = ((el.classList.contains('fixed') ? 1131 : p.offsetHeight) * s) + 'px';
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
