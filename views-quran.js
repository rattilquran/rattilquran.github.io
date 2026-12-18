/* أبلكين إسلامي — Quran views: mushaf, reading, page, tafsir, search, share, player */

const EGYPT_RECITERS = [
  { folder: 'Abdul_Basit_Murattal_192kbps', name: 'عبد الباسط عبد الصمد (مرتل)' },
  { folder: 'Abdul_Basit_Mujawwad_128kbps', name: 'عبد الباسط عبد الصمد (مجوّد)' },
  { folder: 'Minshawy_Murattal_128kbps', name: 'محمد صديق المنشاوي (مرتل)' },
  { folder: 'Minshawy_Mujawwad_192kbps', name: 'محمد صديق المنشاوي (مجوّد)' },
  { folder: 'Husary_128kbps', name: 'محمود خليل الحصري' },
  { folder: 'Muhammad_Jibreel_128kbps', name: 'محمد جبريل' },
  { folder: 'Muhammad_Ayyoub_128kbps', name: 'محمد أيوب' },
];
const pad3 = n => String(n).padStart(3, '0');
const ayahAudioURL = (folder, s, a) => `https://everyayah.com/data/${folder}/${pad3(s)}${pad3(a)}.mp3`;

/* ---------------- player ---------------- */
const player = {
  audio: new Audio(),
  queue: [], index: -1, repeat: 0, timer: null, mode: 'ayah',
  init() {
    const a = this.audio;
    a.preload = 'none';
    a.addEventListener('play', () => this.sync());
    a.addEventListener('pause', () => this.sync());
    a.addEventListener('ended', () => this.next(true));
    a.addEventListener('error', () => { if (a.src) toast('تعذّر تشغيل الصوت'); this.sync(); });
    $('#pl-toggle').onclick = () => this.toggle();
    $('#pl-next').onclick = () => this.next();
    $('#pl-prev').onclick = () => this.prev();
    $('#pl-close').onclick = () => this.stop();
    $('#pl-repeat').onclick = () => {
      this.repeat = (this.repeat + 1) % 3;
      const label = ['تكرار: مغلق', 'تكرار: الآية/السورة', 'تكرار: القائمة'][this.repeat];
      $('#pl-repeat').setAttribute('aria-pressed', String(this.repeat > 0));
      toast(label);
    };
    $('#pl-timer').onclick = () => {
      const opts = [15, 30, 60, 0];
      const pick = opts[(this._timerIdx = ((this._timerIdx ?? -1) + 1) % opts.length)];
      clearTimeout(this.timer);
      if (!pick) { toast('أُلغي مؤقت النوم'); return; }
      this.timer = setTimeout(() => this.stop(), pick * 60000);
      toast('سيتوقف الصوت بعد ' + pick + ' دقيقة');
    };
  },
  sync() {
    const playing = !this.audio.paused && !this.audio.ended;
    $('#pl-toggle').innerHTML = icon(playing ? 'pause' : 'play');
    $$('.list-item.playing').forEach(el => el.classList.remove('playing'));
    const cur = this.queue[this.index];
    if (cur && cur.el) cur.el.classList.add('playing');
  },
  load(items, startIndex = 0, opts = {}) {
    this.queue = items;
    this.mode = opts.mode || 'ayah';
    this.index = startIndex;
    $('#player').classList.add('open');
    $('#player').setAttribute('aria-hidden', 'false');
    document.body.classList.add('player-open');
    this.playCurrent();
  },
  playCurrent() {
    const cur = this.queue[this.index];
    if (!cur) return this.stop();
    this.audio.src = cur.url;
    $('#pl-title').textContent = cur.title || '';
    $('#pl-sub').textContent = cur.sub || '';
    this.audio.play().catch(() => {});
    this.sync();
  },
  toggle() { if (this.audio.paused) this.audio.play().catch(() => {}); else this.audio.pause(); },
  next(auto = false) {
    if (auto && this.repeat === 1) return this.playCurrent();
    if (this.index + 1 < this.queue.length) { this.index++; this.playCurrent(); }
    else if (this.repeat === 2 || !auto) { this.index = 0; this.playCurrent(); }
    else this.stop();
  },
  prev() { if (this.index > 0) { this.index--; this.playCurrent(); } },
  stop() {
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.queue = []; this.index = -1;
    $('#player').classList.remove('open');
    $('#player').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('player-open');
    clearTimeout(this.timer);
    $$('.list-item.playing').forEach(el => el.classList.remove('playing'));
    $$('.ayah.active').forEach(el => el.classList.remove('active'));
  },
};

/* ---------------- mushaf: surah list ---------------- */
VIEWS.mushaf = async (root) => {
  root.innerHTML = '<div class="section-head"><h1>المصحف</h1><p>الرسم العثماني · ١١٤ سورة · ٦٠٤ صفحات</p></div>' +
    '<div class="card tight" style="margin-bottom:12px"><div class="row"><div class="grow"><div class="card-title">الختمة</div>' +
    '<div class="muted">' + ar(khatmahPercent()) + '٪ · ' + ar(Object.keys(state.khatmah.pages || {}).length) + ' صفحة من ٦٠٤</div></div>' +
    '<button class="btn small" id="khatmah-reset">تصفير</button></div>' +
    '<div class="progress" style="margin-top:10px"><i style="width:' + khatmahPercent() + '%"></i></div></div>' +
    '<div class="row wrap" style="margin-bottom:12px">' +
    '<a class="btn primary" href="#/page/' + (state.lastRead ? pageOf(state.lastRead.s, state.lastRead.a) : 1) + '">صفحة المصحف</a>' +
    '<button class="btn" id="resume-btn">كمّل من حيث وقفت</button></div>' +
    '<div class="row wrap" style="margin-bottom:12px;gap:8px">' +
    '<input class="search-input" id="page-jump" inputmode="numeric" placeholder="انتقل إلى صفحة (١–٦٠٤)" style="max-width:230px;padding:9px 14px">' +
    '<select class="select" id="juz-jump"><option value="">الأجزاء</option>' +
    Array.from({length:30},(_,i)=>`<option value="${i+1}">الجزء ${ar(i+1)}</option>`).join('') + '</select></div>' +
    '<div class="surah-grid" id="surah-grid"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>';
  $('#page-jump').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const v = parseInt(String($('#page-jump').value).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);
    if (v >= 1 && v <= 604) location.hash = '#/page/' + v; else toast('أدخل رقم صفحة بين ١ و٦٠٤');
  });
  $('#juz-jump').onchange = (e) => { const j = +e.target.value; if (j) location.hash = '#/page/' + ((j - 1) * 20 + 1); };
  $('#khatmah-reset').onclick = () => { state.khatmah = { pages: {}, start: null }; STORE.set('khatmah', state.khatmah); VIEWS.mushaf(root); };
  $('#resume-btn').onclick = () => {
    if (state.lastRead) location.hash = '#/read/' + state.lastRead.s + '?a=' + state.lastRead.a;
    else location.hash = '#/read/1';
  };
  await loadData('quran');
  $('#surah-grid').innerHTML = state.quran.surahs.map(s => `
    <a class="surah-card" href="#/read/${s.n}">
      <span class="surah-num">${ar(s.n)}</span>
      <span class="surah-meta">
        <span class="surah-name">${esc(s.name)}</span>
        <span class="surah-sub">${s.type === 'Meccan' ? 'مكية' : 'مدنية'} · ${ar(s.ayahs.length)} آية · صفحة ${ar(s.ayahs[0].p)}</span>
      </span>
    </a>`).join('');
};

/* ---------------- reading view ---------------- */
VIEWS.read = async (root, parts, params) => {
  await loadData('quran');
  const n = +parts[0] || 1;
  const su = surahByNum(n);
  if (!su) { root.innerHTML = '<div class="empty">السورة غير موجودة</div>'; return; }
  const startAyah = +(params.get('a') || 0);
  const reciterIdx = STORE.get('reciter', 0);
  let tafsirOn = STORE.get('tafsirOn', false);
  let tafsirEdition = STORE.get('tafsirEdition', 'ar.muyassar');

  root.innerHTML = `
    <div class="section-head"><h1>${esc(su.name)}</h1><p>${su.type === 'Meccan' ? 'مكية' : 'مدنية'} · ${ar(su.ayahs.length)} آية · تبدأ صفحة ${ar(su.ayahs[0].p)}</p></div>
    <div class="reader-bar">
      <a class="btn small" href="#/mushaf">كل السور</a>
      <button class="chip" id="btn-tafsir" aria-pressed="${tafsirOn}">التفسير</button>
      <select class="select" id="tafsir-sel">${TAFSIR_EDITIONS.map(e => `<option value="${e}" ${e === tafsirEdition ? 'selected' : ''}>${TAFSIRS[e]}</option>`).join('')}</select>
      <select class="select" id="reciter-sel">${EGYPT_RECITERS.map((r, i) => `<option value="${i}" ${i === reciterIdx ? 'selected' : ''}>${r.name}</option>`).join('')}</select>
      <button class="btn small primary" id="btn-play-surah">${icon('play', 15)} تلاوة السورة</button>
      <div class="spacer"></div>
      <a class="btn small" href="#/page/${su.ayahs[0].p}">عرض الصفحة</a>
    </div>
    <div class="card" style="padding:8px 16px" id="ayah-list"></div>`;

  const listEl = $('#ayah-list');
  listEl.innerHTML = su.ayahs.map((a, i) => `
    <div class="ayah" data-a="${i + 1}" id="a${i + 1}">
      <div class="ayah-text" translate="no">${a.t} <span class="ayah-mark">۝${ar(i + 1)}</span></div>
      <div class="ayah-tools">
        <button class="icon-btn" data-act="play" data-a="${i + 1}" title="تشغيل">${icon('play', 16)}</button>
        <button class="icon-btn" data-act="tafsir" data-a="${i + 1}" title="التفسير">${icon('pen', 16)}</button>
        <button class="icon-btn" data-act="share" data-a="${i + 1}" title="مشاركة كصورة">${icon('image', 16)}</button>
        <button class="icon-btn" data-act="bookmark" data-a="${i + 1}" title="حفظ آخر قراءة">${icon('bookmark', 16)}</button>
      </div>
      <div class="tafsir hidden" data-tafsir="${i + 1}"></div>
    </div>`).join('');

  const setTafsirUI = () => {
    $('#btn-tafsir').setAttribute('aria-pressed', String(tafsirOn));
    $('#tafsir-sel').classList.toggle('hidden', !tafsirOn);
    $$('[data-tafsir]').forEach(el => el.classList.toggle('hidden', !tafsirOn));
  };
  setTafsirUI();

  async function ensureTafsir(edition) {
    if (state.surahTafsir[edition + ':' + n]) return state.surahTafsir[edition + ':' + n];
    const r = await fetch(`https://api.alquran.cloud/v1/surah/${n}/${edition}`);
    if (!r.ok) throw new Error('tafsir ' + r.status);
    const j = await r.json();
    const arr = j.data.ayahs.map(x => x.text);
    state.surahTafsir[edition + ':' + n] = arr;
    return arr;
  }
  async function fillTafsir() {
    try {
      const arr = await ensureTafsir(tafsirEdition);
      $$('[data-tafsir]').forEach((el, i) => {
        el.innerHTML = `${esc(arr[i] || '')}<span class="src">${TAFSIRS[tafsirEdition]} — المصدر: AlQuran Cloud</span>`;
      });
    } catch (e) { toast('تعذّر تحميل التفسير'); }
  }
  if (tafsirOn) fillTafsir();

  $('#btn-tafsir').onclick = () => {
    tafsirOn = !tafsirOn; STORE.set('tafsirOn', tafsirOn); setTafsirUI();
    if (tafsirOn) fillTafsir();
  };
  $('#tafsir-sel').onchange = (e) => { tafsirEdition = e.target.value; STORE.set('tafsirEdition', tafsirEdition); if (tafsirOn) fillTafsir(); };
  $('#reciter-sel').onchange = (e) => { STORE.set('reciter', +e.target.value); };

  $('#btn-play-surah').onclick = () => {
    const folder = EGYPT_RECITERS[STORE.get('reciter', 0)].folder;
    player.load(su.ayahs.map((a, i) => ({
      url: ayahAudioURL(folder, n, i + 1),
      title: `${su.name} — الآية ${i + 1}`,
      sub: EGYPT_RECITERS[STORE.get('reciter', 0)].name,
      el: $('#a' + (i + 1)),
    })), Math.max(0, startAyah - 1), { mode: 'ayah' });
  };

  listEl.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (!btn) return;
    const a = +btn.dataset.a;
    const act = btn.dataset.act;
    if (act === 'play') {
      const folder = EGYPT_RECITERS[STORE.get('reciter', 0)].folder;
      const items = su.ayahs.map((x, i) => ({ url: ayahAudioURL(folder, n, i + 1), title: `${su.name} — الآية ${i + 1}`, sub: EGYPT_RECITERS[STORE.get('reciter', 0)].name, el: $('#a' + (i + 1)) }));
      player.load(items, a - 1, { mode: 'ayah' });
      $('#a' + a).classList.add('active');
      saveLastRead(n, a);
    } else if (act === 'tafsir') {
      const box = listEl.querySelector(`[data-tafsir="${a}"]`);
      if (!box) return;
      if (!box.innerHTML.trim()) {
        box.innerHTML = '<span class="muted">جارٍ التحميل…</span>';
        ensureTafsir(tafsirEdition).then(arr => {
          box.innerHTML = `${esc(arr[a - 1] || '')}<span class="src">${TAFSIRS[tafsirEdition]} — المصدر: AlQuran Cloud</span>`;
        }).catch(() => { box.innerHTML = '<span class="muted">تعذّر تحميل التفسير</span>'; });
      }
      box.classList.toggle('hidden');
    } else if (act === 'share') {
      shareAyah(n, a);
    } else if (act === 'bookmark') {
      saveLastRead(n, a);
      markPageRead(pageOf(n, a));
      toast('تم حفظ آخر قراءة');
    }
  });

  if (startAyah) {
    const el = $('#a' + startAyah);
    if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('active'); }
  }

  // track last read as the reader scrolls
  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => { if (en.isIntersecting) saveLastRead(n, +en.target.dataset.a); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  $$('.ayah', listEl).forEach(el => io.observe(el));
  window.addEventListener('hashchange', () => io.disconnect(), { once: true });
};

/* ---------------- page view ---------------- */
VIEWS.page = async (root, parts) => {
  await loadData('quran');
  const p = Math.min(604, Math.max(1, +parts[0] || 1));
  const ayahs = pageRange(p);
  if (!ayahs) { root.innerHTML = '<div class="empty">الصفحة غير موجودة</div>'; return; }
  let html = '';
  let lastSurah = 0;
  for (const a of ayahs) {
    if (a.s !== lastSurah) {
      const su = surahByNum(a.s);
      html += `<span class="surah-band">سورة ${esc(su.name)}</span>`;
      if (a.a === 1 && a.s !== 1 && a.s !== 9) {
        html += `<div style="text-align:center;font-size:.85em;color:var(--muted);margin-bottom:6px">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>`;
      }
      lastSurah = a.s;
    }
    html += `${a.t} <span class="ayah-mark">۝${ar(a.a)}</span> `;
  }
  root.innerHTML = `
    <div class="reader-bar">
      <a class="btn small" href="#/page/${Math.max(1, p - 1)}">‹ السابقة</a>
      <span class="chip">صفحة ${ar(p)} من ${ar(604)}</span>
      <a class="btn small" href="#/page/${Math.min(604, p + 1)}">التالية ›</a>
      <div class="spacer"></div>
      <button class="btn small primary" id="mark-read">تمت قراءتها</button>
      <a class="btn small" href="#/read/${ayahs[0].s}?a=${ayahs[0].a}">عرض بالآيات</a>
    </div>
    <div class="page-sheet">
      <div class="page-head"><span>الجزء ${ar(Math.ceil((p - 1) / 20) + 1)}</span><span>${esc(surahByNum(ayahs[0].s).name)}</span></div>
      <div class="page-body" translate="no">${html}</div>
      <div class="page-foot">${ar(p)}</div>
    </div>
    <div class="note" style="margin-top:12px">تقسيم الصفحات هو تقسيم مصحف المدينة (٦٠٤ صفحات). الأسطر تُعاد صياغتها لأن خطوط صفحات مجمع الملك فهد تحتاج ترخيصًا لم يُؤكَّد بعد.</div>`;
  $('#mark-read').onclick = () => {
    markPageRead(p);
    saveLastRead(ayahs[0].s, ayahs[0].a);
    toast('تم تسجيل الصفحة في الختمة');
  };
};

/* ---------------- tafsir section ---------------- */
VIEWS.tafsir = async (root, parts) => {
  await loadData('quran');
  const n = +parts[0] || 0;
  if (!n) {
    root.innerHTML = '<div class="section-head"><h1>التفسير</h1><p>اختر سورة لعرض التفسير بجانب كل آية</p></div><div class="surah-grid">' +
      state.quran.surahs.map(s => `<a class="surah-card" href="#/tafsir/${s.n}"><span class="surah-num">${ar(s.n)}</span><span class="surah-meta"><span class="surah-name">${esc(s.name)}</span><span class="surah-sub">${TAFSIRS[STORE.get('tafsirEdition', 'ar.muyassar')]}</span></span></a>`).join('') + '</div>';
    return;
  }
  const su = surahByNum(n);
  root.innerHTML = `<div class="section-head"><h1>تفسير ${esc(su.name)}</h1><p>${TAFSIRS[STORE.get('tafsirEdition', 'ar.muyassar')]}</p></div>
    <div class="row wrap" style="margin-bottom:12px"><a class="btn small" href="#/tafsir">كل السور</a><a class="btn small" href="#/read/${n}">قراءة السورة</a></div>
    <div class="stack" id="tf"></div>`;
  const edition = STORE.get('tafsirEdition', 'ar.muyassar');
  $('#tf').innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
  try {
    const r = await fetch(`https://api.alquran.cloud/v1/surah/${n}/${edition}`);
    const j = await r.json();
    $('#tf').innerHTML = j.data.ayahs.map((x, i) => `
      <div class="card tight">
        <div class="ayah-text" style="font-size:calc(var(--quran-size) - 4px)" translate="no">${su.ayahs[i].t} <span class="ayah-mark">۝${ar(i + 1)}</span></div>
        <div class="tafsir" style="margin-top:10px">${esc(x.text)}</div>
      </div>`).join('');
  } catch (e) { $('#tf').innerHTML = '<div class="empty">تعذّر تحميل التفسير</div>'; }
};

/* ---------------- search ---------------- */
VIEWS.search = async (root, parts, params) => {
  root.innerHTML = `
    <div class="section-head"><h1>البحث في القرآن</h1><p>ابحث بدون تشكيل — تُطابق الهمزات والألف والياء والتاء المربوطة تلقائيًا</p></div>
    <div class="search-box"><input class="search-input" id="q" placeholder="مثال: الرحمن، الصبر، يوسف" autocomplete="off" enterkeyhint="search"><button class="btn primary" id="go">بحث</button></div>
    <div class="muted" id="hint" style="margin:10px 2px"></div>
    <div class="stack" id="results" style="margin-top:8px"></div>`;
  await loadData('quran');
  const input = $('#q');
  const results = $('#results');
  const hint = $('#hint');
  const index = state.quran.surahs.flatMap(su => su.ayahs.map((a, i) => {
    const { norm, map } = normWithMap(a.t);
    return { s: su.n, name: su.name, a: i + 1, t: a.t, n: norm, map };
  }));

  function run() {
    const q = normAr(input.value);
    if (q.length < 2) { results.innerHTML = ''; hint.textContent = ''; return; }
    const hits = [];
    for (const it of index) {
      const pos = it.n.indexOf(q);
      if (pos >= 0) { hits.push({ ...it, pos }); if (hits.length >= 200) break; }
    }
    hint.textContent = hits.length ? `${ar(hits.length)} نتيجة${hits.length >= 200 ? ' (أول ٢٠٠)' : ''}` : 'لا توجد نتائج';
    results.innerHTML = hits.slice(0, 60).map(h => {
      const startN = h.pos;
      const endN = startN + q.length - 1;
      let from = h.map[startN] ?? 0;
      let to = (h.map[endN] ?? from) + 1;
      while (to < h.t.length && /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/.test(h.t[to])) to++;
      const before = h.t.slice(0, from);
      const mid = h.t.slice(from, to);
      const after = h.t.slice(to);
      return `<a class="result" href="#/read/${h.s}?a=${h.a}">
        <div class="ayah-text" translate="no">${esc(before)}<mark>${esc(mid)}</mark>${esc(after)}</div>
        <div class="result-meta">${esc(h.name)} · الآية ${ar(h.a)}</div></a>`;
    }).join('');
  }
  let t;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 180); });
  $('#go').onclick = run;
  const initial = params && params.get('q');
  if (initial) { input.value = initial; run(); } else input.focus();
};

/* ---------------- share as image ---------------- */
async function shareAyah(s, a) {
  const su = surahByNum(s);
  const text = su.ayahs[a - 1].t;
  try { await document.fonts.load('32px "Amiri Quran"'); } catch (e) {}
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const dark = document.documentElement.dataset.theme === 'dark';
  ctx.fillStyle = dark ? '#0f1d18' : '#f7f4ec';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = dark ? '#2b6b54' : '#0e6b52';
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.fillStyle = dark ? '#46c295' : '#0e6b52';
  ctx.font = '600 30px Cairo, sans-serif';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillText('أبلكين إسلامي', W / 2, 96);

  ctx.fillStyle = dark ? '#e9f1ec' : '#13211c';
  ctx.font = '40px "Amiri Quran", serif';
  const maxW = W - 160;
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  const lh = 74;
  let y = H / 2 - ((lines.length - 1) * lh) / 2;
  for (const l of lines) { ctx.fillText(l, W / 2, y); y += lh; }

  ctx.fillStyle = dark ? '#9db2a8' : '#5f6f68';
  ctx.font = '500 26px Cairo, sans-serif';
  ctx.fillText(`سورة ${su.name} — الآية ${a}`, W / 2, y + 50);
  ctx.font = '400 20px Cairo, sans-serif';
  ctx.fillText('rattilquran.github.io', W / 2, H - 70);

  c.toBlob(async (blob) => {
    const file = new File([blob], `ayah-${s}-${a}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: `سورة ${su.name} — الآية ${a}` }); return; } catch (e) {}
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('تم تنزيل صورة الآية');
  }, 'image/png');
}
