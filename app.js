/* MINA dashboard — client. All numbers are computed here from the decrypted payload. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const DAY = 864e5;
  const NOW = Date.now();
  let D = null;          // payload
  let stale = false;     // data came from cache
  const doneKey = 'mina-done-v1';
  let doneLocal = new Set(JSON.parse(localStorage.getItem(doneKey) || '[]'));

  /* ---------- helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('en-US');
  const hm = (iso) => { const d = new Date(iso); return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); };
  const dm = (iso) => { const d = new Date(iso); return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'numeric' }); };
  const rel = (iso) => {
    if (!iso) return '';
    const ms = NOW - Date.parse(iso);
    const abs = Math.abs(ms);
    const m = Math.round(abs / 6e4), h = Math.round(abs / 36e5), d = Math.round(abs / DAY);
    const t = m < 60 ? `${m} د` : h < 24 ? `${h} س` : d === 1 ? 'يوم' : d < 30 ? `${d} يوم` : `${Math.round(d / 30)} شهر`;
    return ms >= 0 ? `من ${t}` : `بعد ${t}`;
  };
  const dayName = (iso) => {
    const d = new Date(iso), t = new Date();
    const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (same(d, t)) return 'النهاردة';
    const y = new Date(t.getTime() - DAY);
    if (same(d, y)) return 'امبارح';
    return d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'numeric' });
  };
  const projName = (k) => (D.projects.find((p) => p.k === k) || { n: '—' }).n;
  const ownerChip = (o) => (o === 'user' ? '<span class="chip u">مستنية ردك</span>' : o === 'world' ? '<span class="chip w">مستنية حد برّه</span>' : '<span class="chip">شغال عليها الوكيل</span>');
  const open = () => D.todos.filter((t) => t.s === 'open');
  const closed7 = () => D.todos.filter((t) => t.d && Date.parse(t.d) >= NOW - 7 * DAY);
  const pastWake = (t) => (t.w || []).some((w) => w[0] && Date.parse(w[0]) < NOW);
  const staleH = (t) => (NOW - Date.parse(t.l || t.c)) / 36e5;
  const allWakes = () => {
    const out = [];
    for (const t of open()) for (const w of t.w || []) if (w[0]) out.push({ at: w[0], text: w[1], title: t.t, who: 'todo' });
    for (const a of D.agents) for (const w of a.w || []) if (w[0]) out.push({ at: w[0], text: w[1], title: a.n, who: 'agent' });
    return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  };
  const WAIT = /مستني|بانتظار|waiting|رد|reply|لسه|لم يرد|not answered/i;
  const rowHTML = (t, opts = {}) => {
    const isDone = doneLocal.has(t.i);
    const last = (t.u && t.u[0]) ? t.u[0] : null;
    return `<div class="row">
      <button class="ring ${isDone ? 'done' : ''}" data-done="${esc(t.i)}" aria-label="خلصتها">${isDone ? '' : ''}</button>
      <div class="body">
        <p class="ti">${esc(t.t)}</p>
        <div class="me">
          <span class="chip">${esc(projName(t.p))}</span>
          ${ownerChip(t.o)}
          ${opts.badge || ''}
          <span>${esc(rel(t.l || t.c))}</span>
        </div>
        ${opts.snippet && last ? `<div class="me" style="margin-top:4px"><span>${esc(last[2].slice(0, 110))}</span></div>` : ''}
      </div>
    </div>`;
  };

  /* ---------- views ---------- */
  const V = {};

  V.overview = () => {
    const o = open(), wait = o.filter((t) => t.o === 'user'), late = o.filter(pastWake);
    const w7 = closed7(), projs = new Set(o.map((t) => t.p));
    const next = allWakes().filter((w) => Date.parse(w.at) > NOW - 36e5).slice(0, 4);
    const focus = o.filter((t) => t.o === 'user' || pastWake(t))
      .sort((a, b) => (pastWake(b) - pastWake(a)) || (Date.parse(a.l || a.c) - Date.parse(b.l || b.c))).slice(0, 4);
    return `
      <h2 class="t">إنت فين النهاردة</h2>
      <div class="stats">
        <div class="stat"><b>${nf.format(o.length)}</b><span>مهمة مفتوحة</span></div>
        <div class="stat warn"><b>${nf.format(wait.length)}</b><span>مستنية ردك إنت</span></div>
        <div class="stat bad"><b>${nf.format(late.length)}</b><span>عدّت ميعادها</span></div>
        <div class="stat good"><b>${nf.format(w7.length)}</b><span>اتقفلت آخر ٧ أيام</span></div>
        <div class="stat"><b>${nf.format(projs.size)}</b><span>مشروع فيه شغل مفتوح</span></div>
        <div class="stat"><b>${nf.format(D.agents.length)}</b><span>وكيل شغال معاك</span></div>
      </div>
      <h2 class="t">ركّز على دول</h2>
      <div class="card">${focus.length ? focus.map((t) => rowHTML(t, { snippet: true })).join('') : '<div class="empty">مفيش حاجة مستعجلة</div>'}</div>
      <h2 class="t">أقرب حاجات جاية</h2>
      <div class="card">${next.length ? next.map((w) => `<div class="row"><div class="body"><p class="ti">${esc(w.title)}</p>
        <div class="me"><span class="chip ${w.who === 'agent' ? 'g' : ''}">${w.who === 'agent' ? 'وكيل' : 'متابعة'}</span><span>${esc(rel(w.at))} · ${esc(dm(w.at))} ${esc(hm(w.at))}</span></div></div></div>`).join('') : '<div class="empty">مفيش متابعات مجدولة</div>'}</div>
      <p class="note">لقطة البيانات: ${esc(new Date(D.g).toLocaleString('ar-EG'))}</p>`;
  };

  V.tasks = () => {
    const o = open();
    const late = o.filter(pastWake).sort((a, b) => Date.parse(a.l) - Date.parse(b.l));
    const mine = o.filter((t) => t.o === 'user' && !pastWake(t)).sort((a, b) => Date.parse(a.l) - Date.parse(b.l));
    const agent = o.filter((t) => t.o === 'agent' && !pastWake(t));
    const rest = o.filter((t) => t.o === 'world' && !pastWake(t));
    const blk = (title, arr, hint) => `<h2 class="t">${title} · ${nf.format(arr.length)}</h2>
      <div class="card">${arr.length ? arr.map((t) => rowHTML(t, { snippet: true })).join('') : `<div class="empty">${hint}</div>`}</div>`;
    return blk('عدّت ميعادها', late, 'مفيش حاجة عدّت ميعادها') +
      blk('مستنية ردك إنت', mine, 'مفيش حاجة مستنية ردك') +
      blk('شغال عليها الوكيل', agent, 'الوكيل مش شغال على حاجة دلوقتي') +
      blk('مستنية حد برّه', rest, 'مفيش حاجة مستنية حد برّه');
  };

  V.forget = () => {
    const ws = allWakes();
    const soon = ws.filter((w) => Date.parse(w.at) > NOW - 6 * 36e5).slice(0, 8);
    const quiet = open().filter((t) => staleH(t) > 48).sort((a, b) => staleH(b) - staleH(a));
    const nowake = open().filter((t) => !(t.w || []).length);
    return `
      <h2 class="t">متابعات مجدولة جاية</h2>
      <div class="card">${soon.length ? soon.map((w) => `<div class="row"><div class="body"><p class="ti">${esc(w.title)}</p>
        <div class="me"><span class="chip">${esc(rel(w.at))}</span><span>${esc(dm(w.at))} ${esc(hm(w.at))}</span><span>${esc(w.text)}</span></div></div></div>`).join('') : '<div class="empty">مفيش متابعات جاية</div>'}</div>
      <h2 class="t">مهام ساكتة أكتر من ٤٨ ساعة · ${nf.format(quiet.length)}</h2>
      <div class="card">${quiet.length ? quiet.slice(0, 8).map((t) => rowHTML(t, { snippet: true })).join('') : '<div class="empty">كل حاجة اتحركت قريب</div>'}</div>
      <h2 class="t">مهام مالهاش أي متابعة مجدولة · ${nf.format(nowake.length)}</h2>
      <div class="card">${nowake.length ? nowake.slice(0, 8).map((t) => rowHTML(t)).join('') : '<div class="empty">كل مهمة ليها متابعة</div>'}</div>`;
  };

  let projMode = 'cards';
  V.projects = () => {
    const o = open();
    const byProj = D.projects.map((p) => {
      const items = o.filter((t) => t.p === p.k);
      const cl = closed7().filter((t) => t.p === p.k).length;
      const lastTouch = D.todos.filter((t) => t.p === p.k).map((t) => Date.parse(t.l || t.c)).sort((a, b) => b - a)[0];
      return { ...p, items, closed: cl, lastTouch };
    }).filter((p) => p.items.length || p.closed).sort((a, b) => b.items.length - a.items.length);
    const max = Math.max(1, ...byProj.map((p) => p.items.length + p.closed));
    const cards = byProj.map((p) => `
      <div class="card pcard" data-proj="${esc(p.k)}">
        <div class="top"><h3>${esc(p.n)}</h3><span class="n">${nf.format(p.items.length)}</span></div>
        <div class="me" style="color:var(--mu);font-size:11.5px;display:flex;gap:8px;margin-top:4px">
          <span>مفتوح ${nf.format(p.items.length)}</span><span>اتقفل ٧ أيام ${nf.format(p.closed)}</span>
          <span>آخر حركة ${p.lastTouch ? esc(rel(new Date(p.lastTouch).toISOString())) : '—'}</span>
        </div>
        <div class="bar"><div class="track"><i style="width:${Math.round(((p.items.length + p.closed) / max) * 100)}%"></i></div></div>
      </div>`).join('');
    const cols = [
      { t: 'مستنية ردك', f: (t) => t.o === 'user' },
      { t: 'شغال دلوقتي', f: (t) => t.o === 'agent' && staleH(t) <= 24 },
      { t: 'واقف', f: (t) => staleH(t) > 24 && t.o !== 'user' },
      { t: 'اتقفل آخر ٧ أيام', f: (t) => false },
    ];
    const kanban = `<div class="kb">${cols.map((c) => {
      const items = c.t.includes('اتقفل') ? closed7() : o.filter(c.f);
      return `<div class="col"><h4>${c.t} · ${nf.format(items.length)}</h4>
        ${items.slice(0, 6).map((t) => `<div class="mini">${esc(t.t)}<small>${esc(projName(t.p))} · ${esc(rel(t.l || t.c))}</small></div>`).join('') || '<div class="empty">فاضي</div>'}</div>`;
    }).join('')}</div>`;
    return `<div class="toggle">
        <button data-pmode="cards" class="${projMode === 'cards' ? 'on' : ''}">كروت</button>
        <button data-pmode="kanban" class="${projMode === 'kanban' ? 'on' : ''}">كانبان</button>
      </div>
      ${projMode === 'cards' ? cards : kanban}
      ${projMode === 'cards' ? '<p class="note">دوس على كارت المشروع تشوف مهامه.</p>' : ''}
      <div id="projlist"></div>`;
  };

  V.follow = () => {
    const o = open();
    const ext = o.filter((t) => t.o === 'world');
    const waiting = o.filter((t) => t.o !== 'world' && (t.u || []).some((u) => WAIT.test(u[2])) && !ext.includes(t));
    return `
      <h2 class="t">مستنية حد برّه · ${nf.format(ext.length)}</h2>
      <div class="card">${ext.length ? ext.map((t) => rowHTML(t, { snippet: true })).join('') : '<div class="empty">مفيش حاجة مستنية حد برّه</div>'}</div>
      <h2 class="t">آخر تحديث فيها رد مستني · ${nf.format(waiting.length)}</h2>
      <div class="card">${waiting.length ? waiting.map((t) => rowHTML(t, { snippet: true })).join('') : '<div class="empty">مفيش ردود معلّقة</div>'}</div>`;
  };

  V.ideas = () => {
    const list = D.ideas || [];
    return `<h2 class="t">أفكار ومشاريع اتأجلت · ${nf.format(list.length)}</h2>
      <div class="card">${list.length ? list.map((i) => `<div class="row"><div class="body"><p class="ti">${esc(i.t)}</p>
        <div class="me"><span class="chip">${i.s === 'canceled' ? 'اتأجلت' : 'فكرة'}</span><span class="chip ${i.o === 'user' ? 'u' : ''}">${i.o === 'user' ? 'قرارك' : 'الوكيل'}</span></div></div></div>`).join('') : '<div class="empty">مفيش أفكار متأجلة</div>'}</div>
      <p class="note">دي حاجات اتأجلت أو اتلغت فعلاً في سجلك، مش أفكار مخترعة.</p>`;
  };

  V.log = () => {
    const ev = [];
    for (const t of D.todos) for (const u of t.u || []) if (u[0]) ev.push({ at: u[0], title: t.t, text: u[2], by: u[1] });
    ev.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    let out = '', day = '';
    for (const e of ev.slice(0, 60)) {
      const d = dayName(e.at);
      if (d !== day) { out += `<div class="d">${esc(d)}</div>`; day = d; }
      out += `<div class="e"><b>${esc(e.title)}</b><span>${esc(hm(e.at))} · ${e.by === 'u' ? 'إنت' : 'الوكيل'}</span><p>${esc(e.text)}</p></div>`;
    }
    return `<h2 class="t">آخر ${nf.format(Math.min(ev.length, 60))} حركة من ${nf.format(ev.length)}</h2><div class="card log">${out || '<div class="empty">مفيش نشاط</div>'}</div>`;
  };

  V.more = () => `<h2 class="t">كل الصفحات</h2>
    <div class="more">
      <button data-go="forget"><b>حاجات ممكن أنساها</b><small>${nf.format(allWakes().filter((w) => Date.parse(w.at) > NOW).length)} متابعة جاية</small></button>
      <button data-go="ideas"><b>الأفكار</b><small>${nf.format((D.ideas || []).length)} فكرة مؤجلة</small></button>
      <button data-go="log"><b>سجل النشاط</b><small>آخر الحركات</small></button>
      <button data-go="week"><b>الأسبوع</b><small>آخر ٧ أيام + كارت</small></button>
    </div>
    <p class="note">البيانات محسوبة كلها من سجل Instinct بتاعك، مفيش رقم مكتوب بالإيد. لقطة ${esc(new Date(D.g).toLocaleString('ar-EG'))}</p>`;

  /* week + share card */
  const weekData = () => {
    const from = NOW - 7 * DAY;
    const added = D.todos.filter((t) => Date.parse(t.c) >= from);
    const closed = D.todos.filter((t) => t.d && Date.parse(t.d) >= from);
    const ups = [];
    for (const t of D.todos) for (const u of t.u || []) if (u[0] && Date.parse(u[0]) >= from) ups.push({ p: t.p, id: t.i });
    const per = {};
    for (const u of ups) { per[u.p] = per[u.p] || { n: 0, ids: new Set() }; per[u.p].n++; per[u.p].ids.add(u.id); }
    const top = Object.entries(per).sort((a, b) => b[1].n - a[1].n)[0];
    const moved = Object.entries(per).sort((a, b) => b[1].ids.size - a[1].ids.size)[0];
    return { added, closed, ups, per, top, moved, from };
  };

  V.week = () => {
    const w = weekData();
    const rows = Object.entries(w.per).sort((a, b) => b[1].n - a[1].n).slice(0, 6);
    const max = Math.max(1, ...rows.map((r) => r[1].n));
    return `<h2 class="t">آخر ٧ أيام</h2>
      <div class="stats">
        <div class="stat good"><b>${nf.format(w.closed.length)}</b><span>اتقفلت</span></div>
        <div class="stat"><b>${nf.format(w.added.length)}</b><span>اتضافت</span></div>
        <div class="stat"><b>${nf.format(w.ups.length)}</b><span>حركة اتسجلت</span></div>
        <div class="stat"><b>${nf.format(Object.keys(w.per).length)}</b><span>مشروع اتحرك</span></div>
      </div>
      <h2 class="t">أعلى مشاريع</h2>
      <div class="card"><div class="bars">${rows.map(([k, v]) => `<div class="bar"><span>${esc(projName(k))}</span><span>${nf.format(v.n)}</span><div class="track"><i style="width:${Math.round((v.n / max) * 100)}%"></i></div></div>`).join('')}</div></div>
      <h2 class="t">المشروع اللي اتحرك أكتر</h2>
      <div class="card"><p class="ti">${w.moved ? esc(projName(w.moved[0])) : '—'}</p>
        <div class="me"><span>${w.moved ? nf.format(w.moved[1].ids.size) + ' مهمة اتلمست' : ''}</span><span>${w.top ? nf.format(w.top[1].n) + ' حركة أعلى مشروع' : ''}</span></div>
        <p class="note">الأرقام المفتوحة شاملة شغل قديم من قبل الأسبوع ده.</p></div>
      <h2 class="t">كارت الأسبوع ١٠٨٠×١٣٥٠</h2>
      <div class="card"><canvas id="wcard" width="1080" height="1350"></canvas>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button class="btn" id="savecard">نزّل الكارت</button>
          <span class="note" style="margin:0">الكارت من نفس بيانات الشاشة، ومفيهوش أي نص مهام.</span>
        </div></div>`;
  };

  function drawCard() {
    const c = $('#wcard'); if (!c) return;
    const x = c.getContext('2d');
    const w = weekData();
    const W = 1080, H = 1350;
    x.fillStyle = '#0A0E13'; x.fillRect(0, 0, W, H);
    const g = x.createRadialGradient(W / 2, 0, 80, W / 2, 0, 900);
    g.addColorStop(0, '#16232f'); g.addColorStop(1, '#0A0E13');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.direction = 'rtl'; x.textAlign = 'right';
    x.fillStyle = '#4FD1C5'; x.font = '700 34px system-ui,sans-serif';
    x.fillText('MINA', W - 80, 120);
    x.fillStyle = '#E9EFF6'; x.font = '800 62px system-ui,sans-serif';
    x.fillText('أسبوعك في أرقام', W - 80, 210);
    x.fillStyle = '#8FA0B2'; x.font = '400 28px system-ui,sans-serif';
    x.fillText(`${dm(new Date(w.from).toISOString())} — ${dm(new Date().toISOString())}`, W - 80, 262);
    const stats = [
      [w.closed.length, 'اتقفلت'],
      [w.added.length, 'اتضافت'],
      [w.ups.length, 'حركة'],
      [Object.keys(w.per).length, 'مشروع اتحرك'],
    ];
    let y = 380;
    stats.forEach(([n, label], i) => {
      const cx = i % 2 === 0 ? W - 80 : W / 2 - 40;
      if (i === 2) y += 240;
      x.fillStyle = '#E9EFF6'; x.font = '800 96px system-ui,sans-serif'; x.textAlign = 'right';
      x.fillText(nf.format(n), cx, y);
      x.fillStyle = '#8FA0B2'; x.font = '400 30px system-ui,sans-serif';
      x.fillText(label, cx, y + 44);
    });
    y += 190;
    x.fillStyle = '#8FA0B2'; x.font = '600 30px system-ui,sans-serif'; x.textAlign = 'right';
    x.fillText('أعلى المشاريع', W - 80, y); y += 46;
    const rows = Object.entries(w.per).sort((a, b) => b[1].n - a[1].n).slice(0, 5);
    const max = Math.max(1, ...rows.map((r) => r[1].n));
    for (const [k, v] of rows) {
      x.fillStyle = '#C7D4E1'; x.font = '400 30px system-ui,sans-serif'; x.textAlign = 'right';
      x.fillText(projName(k), W - 80, y);
      x.textAlign = 'left'; x.fillStyle = '#4FD1C5'; x.fillText(nf.format(v.n), 80, y);
      x.fillStyle = '#16212d'; x.fillRect(80, y + 14, W - 160, 10);
      x.fillStyle = '#4FD1C5'; x.fillRect(80, y + 14, (W - 160) * (v.n / max), 10);
      y += 74;
    }
    y += 30;
    x.textAlign = 'right'; x.fillStyle = '#8FA0B2'; x.font = '400 26px system-ui,sans-serif';
    x.fillText(w.moved ? `أكتر مشروع اتحرك: ${projName(w.moved[0])} (${nf.format(w.moved[1].ids.size)} مهمة)` : '', W - 80, y);
    x.fillText('الأرقام المفتوحة شاملة شغل قديم قبل الأسبوع ده', W - 80, y + 40);
    x.fillStyle = '#5d6d7d'; x.font = '400 22px system-ui,sans-serif';
    x.fillText(`لقطة بيانات Instinct · ${new Date(D.g).toLocaleString('ar-EG')}`, W - 80, H - 60);
  }

  /* ---------- nav ---------- */
  function go(name) {
    document.querySelectorAll('.sect').forEach((s) => s.classList.remove('on'));
    const v = $(`#v-${name}`);
    if (!v) return;
    v.classList.add('on');
    document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === name));
    if (!v.dataset.built) { v.innerHTML = (V[name] || (() => '<div class="empty">—</div>'))(); v.dataset.built = '1'; }
    if (name === 'week') drawCard();
    window.scrollTo(0, 0);
  }
  function rebuild(name) {
    const v = $(`#v-${name}`);
    if (!v) return;
    v.dataset.built = '';
    if (v.classList.contains('on')) go(name); else v.innerHTML = '';
  }

  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { go(g.dataset.go); return; }
    const pm = e.target.closest('[data-pmode]');
    if (pm) { projMode = pm.dataset.pmode; rebuild('projects'); go('projects'); return; }
    const dn = e.target.closest('[data-done]');
    if (dn) {
      const id = dn.dataset.done;
      if (doneLocal.has(id)) doneLocal.delete(id); else { doneLocal.add(id); celebrate(); }
      localStorage.setItem(doneKey, JSON.stringify([...doneLocal]));
      const name = document.querySelector('.sect.on').id.replace('v-', '');
      rebuild(name); go(name);
      return;
    }
    const pc = e.target.closest('[data-proj]');
    if (pc) {
      const k = pc.dataset.proj;
      const items = open().filter((t) => t.p === k);
      $('#projlist').innerHTML = `<h2 class="t">${esc(projName(k))} · ${nf.format(items.length)} مفتوحة</h2><div class="card">${items.map((t) => rowHTML(t, { snippet: true })).join('') || '<div class="empty">مفيش مهام مفتوحة</div>'}</div>`;
      $('#projlist').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (e.target.id === 'savecard') {
      const c = $('#wcard');
      c.toBlob((b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = 'mina-week.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, 'image/png');
    }
  });

  function celebrate() {
    const c = $('#celeb');
    c.classList.add('on');
    const disc = c.firstElementChild;
    disc.style.animation = 'none'; void disc.offsetWidth; disc.style.animation = '';
    setTimeout(() => c.classList.remove('on'), 1100);
  }

  /* ---------- unlock ---------- */
  async function deriveKey(pw, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }

  async function loadData() {
    let buf;
    try {
      const r = await fetch('data.bin', { cache: 'no-store' });
      if (!r.ok) throw new Error('http ' + r.status);
      if (r.headers.get('x-mina-cache') || navigator.onLine === false) stale = true;
      buf = await r.arrayBuffer();
    } catch (e) {
      const c = await caches.match('data.bin');
      if (!c) throw new Error('no-data');
      buf = await c.arrayBuffer();
      stale = true;
    }
    return new Uint8Array(buf);
  }

  async function unlock(pw) {
    const bytes = await loadData();
    const salt = bytes.slice(0, 16), iv = bytes.slice(16, 28), ct = bytes.slice(28);
    const key = await deriveKey(pw, salt);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    D = JSON.parse(new TextDecoder().decode(plain));
    return true;
  }

  $('#pwform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#unlock'), err = $('#err');
    btn.disabled = true; err.textContent = '';
    try {
      await unlock($('#pw').value);
      $('#lock').style.display = 'none';
      $('#app').classList.add('on');
      $('#snap').textContent = 'لقطة ' + new Date(D.g).toLocaleString('ar-EG', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
      if (stale) { const b = $('#offline'); b.classList.add('on'); b.textContent = `مفيش نت — دي بيانات محفوظة من ${new Date(D.g).toLocaleString('ar-EG')}، مش لايف.`; }
      go('overview');
    } catch (ex) {
      err.textContent = ex && ex.message === 'no-data' ? 'مفيش بيانات محفوظة على الجهاز. افتح النت أول مرة.' : 'كلمة السر غلط.';
      btn.disabled = false;
    }
  });

  window.addEventListener('online', () => { const b = $('#offline'); if (b) b.classList.remove('on'); });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
})();
