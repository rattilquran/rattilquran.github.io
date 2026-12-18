/* أبلكين إسلامي — remaining views: tilawa, radio, adhkar, duas, prayer, hadith, tasbih */

/* ---------------- tilawa: 40 reciters, full surah ---------------- */
VIEWS.tilawa = async (root) => {
  root.innerHTML = `<div class="section-head"><h1>التلاوة</h1><p>سورة كاملة بصوت القارئ — من AlQuran Cloud</p></div>
    <div class="row wrap" style="margin-bottom:12px">
      <select class="select" id="reciter"></select>
      <span class="muted" id="reciter-count"></span>
    </div>
    <div class="surah-grid" id="grid"></div>`;
  const [reciters] = await Promise.all([loadData('reciters'), loadData('quran')]);
  const sel = $('#reciter');
  sel.innerHTML = reciters.map((r, i) => `<option value="${i}" ${i === STORE.get('tilawaReciter', 0) ? 'selected' : ''}>${esc(r.ar)}</option>`).join('');
  $('#reciter-count').textContent = ar(reciters.length) + ' قارئًا متاحًا';
  const render = () => {
    const r = reciters[+sel.value];
    $('#grid').innerHTML = state.quran.surahs.map(s => `
      <button class="surah-card" data-s="${s.n}">
        <span class="surah-num">${ar(s.n)}</span>
        <span class="surah-meta"><span class="surah-name">${esc(s.name)}</span><span class="surah-sub">${ar(s.ayahs.length)} آية</span></span>
      </button>`).join('');
    $$('#grid .surah-card').forEach(card => {
      card.onclick = () => {
        const s = +card.dataset.s;
        const su = surahByNum(s);
        player.load([{
          url: `https://cdn.islamic.network/quran/audio-surah/128/${r.id}/${s}.mp3`,
          title: su.name, sub: r.ar,
        }], 0, { mode: 'surah' });
      };
    });
  };
  sel.onchange = () => { STORE.set('tilawaReciter', +sel.value); render(); };
  render();
};

/* ---------------- radio ---------------- */
VIEWS.radio = async (root) => {
  root.innerHTML = `<div class="section-head"><h1>الإذاعات</h1><p>بث مباشر لإذاعات القرآن الكريم</p></div><div class="list" id="list"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>`;
  let radios;
  try { radios = await loadData('radios'); } catch (e) {
    $('#list').innerHTML = '<div class="empty">تعذّر تحميل قائمة الإذاعات</div>'; return;
  }
  $('#list').innerHTML = radios.map((r, i) => `
    <button class="list-item" data-i="${i}">
      <span class="lead">${icon('radio', 18)}</span>
      <span class="grow"><span class="t">${esc(r.name)}</span><span class="s">${esc(r.country || 'بث مباشر')}</span></span>
      <span class="icon-btn">${icon('play', 15)}</span>
    </button>`).join('');
  $$('#list .list-item').forEach(el => {
    el.onclick = () => {
      const r = radios[+el.dataset.i];
      player.load([{ url: r.url, title: r.name, sub: r.country || 'بث مباشر' }], 0, { mode: 'radio' });
    };
  });
};

/* ---------------- adhkar ---------------- */
function todayKey() { return new Date().toISOString().slice(0, 10); }
VIEWS.adhkar = async (root, parts) => {
  const data = await loadData('adhkar');
  const i = parts[0] != null ? +parts[0] : null;
  if (i == null || !data[i]) {
    root.innerHTML = `<div class="section-head"><h1>الأذكار</h1><p>من حصن المسلم — عدّاد لكل ذكر</p></div>
      <div class="list">${data.map((c, idx) => `
        <a class="list-item" href="#/adhkar/${idx}">
          <span class="lead">${icon('beads', 18)}</span>
          <span class="grow"><span class="t">${esc(c.title)}</span><span class="s">${ar(c.items.length)} ذكر</span></span>
          <span class="muted">›</span>
        </a>`).join('')}</div>`;
    return;
  }
  const ch = data[i];
  const key = 'adhkar:' + todayKey() + ':' + i;
  const done = STORE.get(key, {});
  root.innerHTML = `<div class="section-head"><h1>${esc(ch.title)}</h1><p>اضغط العدّاد بعد كل ذكر</p></div>
    <div class="row wrap" style="margin-bottom:12px"><a class="btn small" href="#/adhkar">كل الأذكار</a><button class="btn small" id="reset">تصفير</button></div>
    <div class="stack">${ch.items.map((it, k) => `
      <div class="dhikr">
        <div class="dhikr-text" translate="no">${esc(it.t)}</div>
        <div class="dhikr-foot">
          <button class="counter-btn" data-k="${k}" data-target="${it.r || 1}">${ar(done[k] || 0)} / ${ar(it.r || 1)}</button>
          <div class="progress"><i style="width:${Math.min(100, ((done[k] || 0) / (it.r || 1)) * 100)}%"></i></div>
        </div>
      </div>`).join('')}</div>`;
  const save = () => STORE.set(key, done);
  $$('.counter-btn').forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.k, target = +btn.dataset.target;
      done[k] = Math.min(target, (done[k] || 0) + 1);
      btn.textContent = `${ar(done[k])} / ${ar(target)}`;
      const bar = btn.parentElement.querySelector('.progress > i');
      bar.style.width = Math.min(100, (done[k] / target) * 100) + '%';
      if (done[k] >= target) { btn.classList.add('done'); if (navigator.vibrate) navigator.vibrate(30); }
      save();
    };
  });
  $('#reset').onclick = () => { Object.keys(done).forEach(k => delete done[k]); save(); VIEWS.adhkar(root, [String(i)]); };
};

/* ---------------- duas ---------------- */
VIEWS.duas = async (root, parts) => {
  const data = await loadData('duas');
  const i = parts[0] != null ? +parts[0] : null;
  if (i == null || !data[i]) {
    root.innerHTML = `<div class="section-head"><h1>الأدعية</h1><p>أدعية من الكتاب والسنة — حصن المسلم</p></div>
      <div class="list">${data.map((c, idx) => `
        <a class="list-item" href="#/duas/${idx}">
          <span class="lead">${icon('hands', 18)}</span>
          <span class="grow"><span class="t">${esc(c.title)}</span><span class="s">${ar(c.items.length)} دعاء</span></span>
          <span class="muted">›</span>
        </a>`).join('')}</div>`;
    return;
  }
  const ch = data[i];
  root.innerHTML = `<div class="section-head"><h1>${esc(ch.title)}</h1><p>${ar(ch.items.length)} دعاء</p></div>
    <a class="btn small" href="#/duas" style="margin-bottom:12px">كل الأدعية</a>
    <div class="stack">${ch.items.map(it => `<div class="dhikr"><div class="dhikr-text" translate="no">${esc(it.t)}</div></div>`).join('')}</div>`;
};

/* ---------------- prayer ---------------- */
VIEWS.prayer = async (root) => {
  root.innerHTML = '<div class="section-head"><h1>مواقيت الصلاة</h1><p>الفيوم، مصر · الهيئة المصرية العامة للمساحة</p></div><div id="prayer-box"><div class="skeleton"></div></div>';
  try {
    const t = await getPrayerTimes();
    $('#prayer-box').innerHTML = prayerCardHTML(t);
    const np = nextPrayer(t.timings);
    const [h, m] = np.at.split(':').map(Number);
    const now = new Date();
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    if (target < now) target.setDate(target.getDate() + 1);
    const diff = Math.round((target - now) / 60000);
    const hh = Math.floor(diff / 60), mm = diff % 60;
    $('#prayer-box').insertAdjacentHTML('beforeend',
      `<div class="card" style="margin-top:12px"><div class="card-title">متبقٍ على ${np.name}</div>
       <div class="muted">${ar(hh)} ساعة و${ar(mm)} دقيقة</div></div>`);
  } catch (e) {
    $('#prayer-box').innerHTML = '<div class="empty">تعذّر تحميل المواقيت. تحقّق من الاتصال.</div>';
  }
};

/* ---------------- hadith ---------------- */
VIEWS.hadith = async (root, parts) => {
  const data = await loadData('hadith');
  const i = parts[0] != null ? +parts[0] : null;
  if (i == null || !data[i]) {
    root.innerHTML = `<div class="section-head"><h1>الأحاديث</h1><p>الأربعون النووية والأربعون القدسية</p></div>
      <div class="list">${data.map((b, idx) => `
        <a class="list-item" href="#/hadith/${idx}">
          <span class="lead">${icon('stack', 18)}</span>
          <span class="grow"><span class="t">${esc(b.book)}</span><span class="s">${ar(b.items.length)} حديثًا</span></span>
          <span class="muted">›</span>
        </a>`).join('')}</div>`;
    return;
  }
  const b = data[i];
  root.innerHTML = `<div class="section-head"><h1>${esc(b.book)}</h1><p>${ar(b.items.length)} حديثًا</p></div>
    <a class="btn small" href="#/hadith" style="margin-bottom:12px">كل الكتب</a>
    <div class="stack">${b.items.map(h => `
      <div class="card">
        <div class="row" style="margin-bottom:6px"><span class="badge">حديث ${ar(h.n)}</span></div>
        <div class="dhikr-text" style="font-size:19px" translate="no">${esc(h.t)}</div>
      </div>`).join('')}</div>`;
};

/* ---------------- tasbih ---------------- */
VIEWS.tasbih = async (root) => {
  const count = STORE.get('tasbih', 0);
  const target = STORE.get('tasbihTarget', 33);
  const phrases = ['سُبْحَانَ اللَّهِ', 'الْحَمْدُ لِلَّهِ', 'اللَّهُ أَكْبَرُ', 'لَا إِلَهَ إِلَّا اللَّهُ'];
  const idx = STORE.get('tasbihPhrase', 0);
  root.innerHTML = `
    <div class="section-head"><h1>السبحة</h1><p>عدّاد تسبيح</p></div>
    <div class="card" style="text-align:center;padding:28px 18px">
      <div class="dhikr-text" id="phrase" style="font-size:30px">${phrases[idx]}</div>
      <button id="counter" style="margin:22px auto 10px;width:190px;height:190px;border-radius:50%;border:0;background:var(--accent);color:var(--accent-contrast);font-size:54px;font-weight:700">${ar(count)}</button>
      <div class="muted" id="target-label">الهدف: ${ar(target)}</div>
      <div class="row" style="justify-content:center;margin-top:16px;gap:8px">
        <button class="btn small" data-target="33">٣٣</button>
        <button class="btn small" data-target="100">١٠٠</button>
        <button class="btn small" data-target="1000">١٠٠٠</button>
        <button class="btn small" id="reset">تصفير</button>
      </div>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn small" id="next-phrase">تغيير الذكر</button></div>
    </div>`;
  let c = count;
  $('#counter').onclick = () => {
    c++;
    $('#counter').textContent = ar(c);
    STORE.set('tasbih', c);
    if (navigator.vibrate) navigator.vibrate(12);
    if (c % target === 0) toast('بلغت ' + ar(target) + ' تسبيحة');
  };
  $$('[data-target]').forEach(b => b.onclick = () => { STORE.set('tasbihTarget', +b.dataset.target); VIEWS.tasbih(root); });
  $('#reset').onclick = () => { STORE.set('tasbih', 0); VIEWS.tasbih(root); };
  $('#next-phrase').onclick = () => { STORE.set('tasbihPhrase', (idx + 1) % phrases.length); VIEWS.tasbih(root); };
};
