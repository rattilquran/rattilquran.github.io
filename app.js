/* رتّل — core: state, router, helpers, home */
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/[0-9]/g, d => AR_DIGITS[+d]);

const STORE = {
  get(k, d) { try { const v = localStorage.getItem('ai:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ai:' + k, JSON.stringify(v)); } catch (e) {} },
};

const state = {
  theme: STORE.get('theme', (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'),
  fontStep: STORE.get('fontStep', 1),
  lastRead: STORE.get('lastRead', null),
  khatmah: STORE.get('khatmah', { pages: {}, start: null }),
  quran: null,
  reciters: null,
  radios: null,
  adhkar: null,
  duas: null,
  hadith: null,
  tafsirCache: {},
  surahTafsir: {},
};

const FONT_STEPS = [24, 27, 30, 34, 38, 44];
const TAFSIRS = {
  'ar.muyassar': 'التفسير الميسر',
  'ar.jalalayn': 'تفسير الجلالين',
  'ar.waseet': 'التفسير الوسيط',
  'ar.baghawi': 'تفسير البغوي',
  'ar.qurtubi': 'تفسير القرطبي',
};
const TAFSIR_EDITIONS = Object.keys(TAFSIRS);

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  const b = $('#btn-theme');
  if (b) { b.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon'); b.setAttribute('aria-pressed', String(state.theme === 'dark')); }
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#0c1512' : '#0e6b52');
}
function applyFont() {
  const size = FONT_STEPS[state.fontStep] || 30;
  document.documentElement.style.setProperty('--quran-size', size + 'px');
}

function toast(msg, ms = 1800) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

const cache = {};
async function loadData(name) {
  if (state[name]) return state[name];
  if (!cache[name]) {
    cache[name] = fetch(name + '.json', { cache: 'force-cache' })
      .then(r => { if (!r.ok) throw new Error(name + ': ' + r.status); return r.json(); });
  }
  state[name] = await cache[name];
  return state[name];
}

/* ---------- Quran helpers ---------- */
const surahByNum = n => state.quran.surahs.find(s => s.n === +n);
function ayahAt(s, a) { const su = surahByNum(s); return su ? su.ayahs[a - 1] : null; }
function globalIndex(s, a) { let i = 0; for (const su of state.quran.surahs) { if (su.n === s) return i + a - 1; i += su.ayahs.length; } return -1; }
function pageOf(s, a) { const x = ayahAt(s, a); return x ? x.p : 1; }
function pageStart(p) { const key = state.quran.firstOfPage[p]; if (!key) return null; const [s, a] = key.split(':').map(Number); return { s, a }; }
function pageRange(p) {
  const start = pageStart(p);
  const next = p < 604 ? pageStart(p + 1) : null;
  if (!start) return null;
  const from = globalIndex(start.s, start.a);
  const to = next ? globalIndex(next.s, next.a) - 1 : 6235;
  const out = [];
  let i = from;
  for (const su of state.quran.surahs) {
    for (let a = 1; a <= su.ayahs.length; a++) {
      const gi = globalIndex(su.n, a);
      if (gi >= from && gi <= to) out.push({ s: su.n, a, t: su.ayahs[a - 1].t, p: su.ayahs[a - 1].p });
    }
  }
  return out;
}

/* ---------- search normalisation ---------- */
function normAr(s) {
  return String(s)
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C-\u200F\uFEFF]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه').replace(/\s+/g, ' ')
    .trim();
}

// normalise while keeping a map back to the original character offsets
function normWithMap(s) {
  let norm = '', map = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C-\u200F\uFEFF]/.test(ch)) continue;
    let out = ch;
    if ('أإآٱ'.includes(ch)) out = 'ا';
    else if (ch === 'ى') out = 'ي';
    else if (ch === 'ؤ') out = 'و';
    else if (ch === 'ئ') out = 'ي';
    else if (ch === 'ة') out = 'ه';
    if (out === ' ') {
      if (norm.endsWith(' ')) continue;
    }
    norm += out; map.push(i);
  }
  return { norm: norm.trim(), map };
}

/* ---------- last read / khatmah ---------- */
function saveLastRead(s, a) {
  state.lastRead = { s: +s, a: +a, at: Date.now() };
  STORE.set('lastRead', state.lastRead);
}
function markPageRead(p) {
  state.khatmah.pages[p] = 1;
  if (!state.khatmah.start) state.khatmah.start = Date.now();
  STORE.set('khatmah', state.khatmah);
}
function khatmahPercent() {
  const n = Object.keys(state.khatmah.pages || {}).length;
  return Math.min(100, Math.round((n / 604) * 100));
}

/* ---------- router ---------- */
const VIEWS = {};
function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [path, qs] = hash.split('?');
  const parts = path.split('/').filter(Boolean);
  const name = parts[0] || 'home';
  const params = new URLSearchParams(qs || '');
  const view = VIEWS[name] || VIEWS.home;
  $$('#tabs .tab').forEach(t => {
    const r = t.dataset.route;
    const active = r === name || (name === 'page' && r === 'mushaf') || (name === 'read' && r === 'mushaf') || (name === 'surah' && r === 'mushaf');
    t.setAttribute('aria-current', active ? 'page' : 'false');
  });
  const app = $('#app');
  app.innerHTML = '';
  window.scrollTo({ top: 0 });
  try {
    view(app, parts.slice(1), params);
  } catch (err) {
    console.error(err);
    app.innerHTML = '<div class="empty">حدث خطأ في تحميل هذا القسم.<br><small>' + esc(err.message) + '</small></div>';
  }
}

/* ---------- home ---------- */
VIEWS.home = async (root) => {
  root.innerHTML = `
    <section class="hero">
      <h1>رتّل</h1>
      <p>المصحف الشريف بالرسم العثماني، تفسير عربي بجانب كل آية، تلاوة بصوت كبار القراء، وأذكار ومواقيت صلاة الفيوم.</p>
      <div class="hero-ayah" id="home-ayah">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
      <div class="hero-actions">
        <a class="btn on-dark" href="#/mushaf">ابدأ القراءة</a>
        <a class="btn on-dark" href="#/tilawa">استمع الآن</a>
      </div>
    </section>
    <div id="home-continue"></div>
    <div class="tiles" id="home-tiles"></div>
    <div id="home-prayer" style="margin-top:16px"></div>
    <div id="home-dhikr" style="margin-top:16px"></div>
  `;

  const tiles = [
    ['book', 'المصحف', 'صفحات المصحف الـ604 وتلاوة آية بآية', '#/mushaf'],
    ['headphones', 'التلاوة', 'قُرّاء مصر والعالم بسورة كاملة', '#/tilawa'],
    ['radio', 'الإذاعات', 'بث مباشر لإذاعات القرآن', '#/radio'],
    ['pen', 'التفسير', 'الميسر والجلالين والوسيط بجانب الآية', '#/tafsir'],
    ['beads', 'الأذكار', 'عدّاد أذكار الصباح والمساء والنوم', '#/adhkar'],
    ['hands', 'الأدعية', 'أدعية من الكتاب والسنة', '#/duas'],
    ['mosque', 'المواقيت', 'مواقيت الصلاة في الفيوم والتاريخ الهجري', '#/prayer'],
    ['stack', 'الأحاديث', 'الأربعون النووية والأحاديث القدسية', '#/hadith'],
    ['counter', 'السبحة', 'عدّاد تسبيح بسيط', '#/tasbih'],
    ['search', 'البحث', 'بحث فوري في القرآن بدون تشكيل', '#/search'],
  ];
  $('#home-tiles').innerHTML = tiles.map(([ico, t, d, href]) =>
    `<a class="tile" href="${href}"><span class="ico">${icon(ico, 22)}</span><span class="t">${t}</span><span class="d">${d}</span></a>`).join('');

  // The saved-read summary needs the Quran index to be available first.
  try { await loadData('quran'); } catch (e) {}

  // continue reading
  if (state.quran && state.lastRead) {
    const su = surahByNum(state.lastRead.s);
    if (su) {
      $('#home-continue').innerHTML = `
        <div class="card" style="margin-top:14px">
          <div class="row">
            <div class="grow">
              <div class="card-title">كمّل من حيث وقفت</div>
              <div class="muted">${esc(su.name)} — الآية ${ar(state.lastRead.a)} · صفحة ${ar(pageOf(state.lastRead.s, state.lastRead.a))}</div>
            </div>
            <a class="btn primary" href="#/read/${state.lastRead.s}">متابعة</a>
          </div>
          <div class="row" style="margin-top:12px">
            <div class="progress"><i style="width:${khatmahPercent()}%"></i></div>
            <span class="muted">${ar(khatmahPercent())}٪ من الختمة</span>
          </div>
        </div>`;
    }
  }

  // ayah of the day (deterministic by date)
  try {
    const day = Math.floor(Date.now() / 864e5);
    const picks = [[94, 5], [13, 28], [39, 53], [3, 139], [55, 13], [2, 152], [65, 3], [17, 82], [24, 35], [59, 22], [2, 186], [40, 60]];
    const [s, a] = picks[day % picks.length];
    const su = surahByNum(s);
    $('#home-ayah').innerHTML = esc(su.ayahs[a - 1].t) + ` <span class="ayah-num">${ar(a)}</span>`;
    $('#home-ayah').style.cursor = 'pointer';
    $('#home-ayah').onclick = () => { location.hash = '#/read/' + s + '?a=' + a; };
  } catch (e) { /* offline */ }

  // prayer strip
  try {
    const t = await getPrayerTimes();
    $('#home-prayer').innerHTML = prayerCardHTML(t, true);
  } catch (e) {}

  // dhikr of the day
  try {
    const d = await loadData('adhkar');
    const ch = d[day % d.length];
    if (ch) {
      $('#home-dhikr').innerHTML = `
        <div class="card">
          <div class="row"><div class="card-title">ذكر اليوم</div><div class="spacer"></div><a class="btn small" href="#/adhkar">كل الأذكار</a></div>
          <div class="dhikr-text" style="margin-top:8px">${esc(ch.items[0].t)}</div>
          <div class="muted" style="margin-top:6px">${esc(ch.title)}</div>
        </div>`;
    }
  } catch (e) {}
};

/* ---------- prayer times ---------- */
const PRAYERS = [['Fajr', 'الفجر'], ['Sunrise', 'الشروق'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
let prayerCache = null;
async function getPrayerTimes() {
  const key = 'prayer:' + new Date().toISOString().slice(0, 10);
  const cached = STORE.get(key, null);
  if (cached) return cached;
  const url = 'https://api.aladhan.com/v1/timingsByCity?city=Fayoum&country=Egypt&method=5';
  const r = await fetch(url);
  if (!r.ok) throw new Error('prayer ' + r.status);
  const j = await r.json();
  const data = { timings: j.data.timings, hijri: j.data.date.hijri, greg: j.data.date.gregorian, city: 'الفيوم' };
  STORE.set(key, data);
  prayerCache = data;
  return data;
}
function nextPrayer(timings) {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  for (const [k, name] of PRAYERS) {
    if (k === 'Sunrise') continue;
    const [h, m] = timings[k].split(':').map(Number);
    if (h * 60 + m > mins) return { k, name, at: timings[k] };
  }
  return { k: 'Fajr', name: 'الفجر', at: timings.Fajr, tomorrow: true };
}
function prayerCardHTML(t, compact) {
  const np = nextPrayer(t.timings);
  const hij = t.hijri;
  const months = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const head = `<div class="row"><div><div class="card-title">مواقيت الصلاة — ${esc(t.city)}</div>
    <div class="muted">${ar(hij.day)} ${months[+hij.month - 1] || ''} ${ar(hij.year)} هـ · ${dayNames[new Date().getDay()]}</div></div>
    <div class="spacer"></div><span class="badge">التالي: ${np.name} ${ar(np.at)}</span></div>`;
  const grid = `<div class="prayer-grid" style="margin-top:12px">${PRAYERS.map(([k, name]) =>
    `<div class="prayer ${k === np.k ? 'next' : ''}"><div class="n">${name}</div><div class="v">${ar(t.timings[k])}</div></div>`).join('')}</div>`;
  return `<div class="card">${head}${grid}
    <div class="note" style="margin-top:10px">طريقة الحساب: الهيئة المصرية العامة للمساحة · المصدر: AlAdhan</div></div>`;
}

/* ---------- boot ---------- */
function boot() {
  applyTheme();
  applyFont();
  $('#btn-theme').onclick = () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; STORE.set('theme', state.theme); applyTheme(); };
  $('#btn-font').onclick = () => { state.fontStep = (state.fontStep + 1) % FONT_STEPS.length; STORE.set('fontStep', state.fontStep); applyFont(); toast('حجم الخط: ' + FONT_STEPS[state.fontStep] + 'px'); };
  $('#btn-search').onclick = () => { location.hash = '#/search'; };
  if (typeof player !== 'undefined') player.init();
  $$('[data-icon]').forEach(el => { if (!el.innerHTML.trim()) el.innerHTML = icon(el.dataset.icon); });
  window.addEventListener('hashchange', route);
  route();
}
document.addEventListener('DOMContentLoaded', boot);
