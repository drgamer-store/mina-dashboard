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
        <div class="stat warn"><b>${nf.format(wait.length)}</b><span>مستنية ردك إنت</span></div>
        <div class="stat"><b>${nf.format(o.length - wait.length)}</b><span>شغال عليها دلوقتي</span></div>
        <div class="stat good"><b>${nf.format(w7.length)}</b><span>اتقفلت آخر ٧ أيام</span></div>
        <div class="stat bad"><b>${nf.format(late.length)}</b><span>عدّت ميعادها</span></div>
        <div class="stat"><b>${nf.format(projs.size)}</b><span>مشروع فيه شغل مفتوح</span></div>
        <div class="stat"><b>${nf.format(D.agents.length)}</b><span>وكيل شغال معاك</span></div>
      </div>
      <h2 class="t">ركّز على دول</h2>
      <div class="card">${focus.length ? focus.map((t) => rowHTML(t, { snippet: true })).join('') : '<div class="empty">مفيش حاجة مستعجلة</div>'}</div>
      <h2 class="t">أقرب حاجات جاية</h2>
      <div class="card">${next.length ? next.map((w) => `<div class="row"><div class="body"><p class="ti">${esc(w.title)}</p>
        <div class="me"><span class="chip ${w.who === 'agent' ? 'g' : ''}">${w.who === 'agent' ? 'وكيل' : 'متابعة'}</span><span>${esc(rel(w.at))} · ${esc(dm(w.at))} ${esc(hm(w.at))}</span></div></div></div>`).join('') : '<div class="empty">مفيش متابعات مجدولة</div>'}</div>
      <p class="note">لقطة البيانات: ${esc(new Date(D.g).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' }))}</p>`;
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
    <p class="note">البيانات محسوبة كلها من سجل Instinct بتاعك، مفيش رقم مكتوب بالإيد. لقطة ${esc(new Date(D.g).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' }))}</p>`;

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
    x.fillText(`لقطة بيانات Instinct · ${new Date(D.g).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' })}`, W - 80, H - 60);
  }

  /* ---------- office view (floor plan) ---------- */
  let officeSel = null;
  const OST = {
    late: ['#FF6B6B', 'متأخر'],
    wait: ['#F5C24B', 'مستني ردك'],
    live: ['#57D68D', 'شغال'],
    idle: ['#71859a', 'واقف'],
  };
  const deskRows = () => {
    const o = open(), c7 = closed7();
    return D.projects.map((p) => {
      const items = o.filter((t) => t.p === p.k);
      const late = items.filter(pastWake).length;
      const wait = items.filter((t) => t.o === 'user').length;
      const fresh = items.some((t) => staleH(t) <= 24);
      const touches = D.todos.filter((t) => t.p === p.k).map((t) => Date.parse(t.l || t.c));
      const lastTouch = touches.length ? Math.max(...touches) : 0;
      const st = late ? 'late' : wait ? 'wait' : fresh ? 'live' : 'idle';
      return { k: p.k, n: p.n, e: p.e || '', items, late, wait, st, lastTouch, closed: c7.filter((t) => t.p === p.k).length };
    });
  };
  const pickDesks = () => {
    const all = deskRows(), rk = { late: 0, wait: 1, live: 2, idle: 3 };
    const work = all.filter((a) => a.items.length).sort((a, b) => (rk[a.st] - rk[b.st]) || (b.items.length - a.items.length));
    const rest = all.filter((a) => !a.items.length && (a.closed || a.lastTouch)).sort((a, b) => b.lastTouch - a.lastTouch);
    return work.concat(rest).slice(0, 6);
  };

  /* isometric helpers */
  const C30 = 0.8660254, S30 = 0.5, OU = 104;
  const ip = (gx, gy) => ({ x: (gx - gy) * OU, y: (gx + gy) * OU * 0.5 });
  const off = (p, dx, dy) => ({ x: p.x + dx, y: p.y + dy });
  const pts = (a) => a.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const pg = (a, fill, o = '') => `<polygon points="${pts(a)}" fill="${fill}" ${o}/>`;
  const cube = (p, w, d, h, top, l, r, st = '') => {
    const bx = w * C30, by = w * S30, cx = -d * C30, cy = d * S30;
    const A = p, B = off(p, bx, by), C = off(B, cx, cy), Dp = off(p, cx, cy);
    const u = (q) => ({ x: q.x, y: q.y - h });
    return pg([u(A), u(B), u(C), u(Dp)], top, st) + pg([u(Dp), u(C), C, Dp], l, st) + pg([u(B), u(C), C, B], r, st);
  };
  const topPt = (p, h, a, b) => ({ x: p.x + (a - b) * C30, y: p.y + (a + b) * S30 - h });

  const DW = 100, DD = 62, DH = 30;
  const deskArt = (p, st, key, sel) => {
    const col = OST[st][0], c = { x: p.x + (DW - DD) * C30 / 2, y: p.y + (DW + DD) * S30 / 2 + 10 };
    let s = '';
    s += `<ellipse cx="${(c.x + 6).toFixed(1)}" cy="${(c.y + 8).toFixed(1)}" rx="80" ry="40" fill="#0a1020" opacity="0.22"/>`;
    s += `<ellipse cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" rx="84" ry="43" fill="${col}" opacity="${sel ? 0.24 : 0.13}"/>`;
    s += `<ellipse cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" rx="56" ry="28" fill="none" stroke="${col}" stroke-width="1.6" opacity="0.55"/>`;
    /* chair (front of the desk) */
    const ch = off(p, 66, 30);
    s += `<ellipse cx="${(ch.x + 10).toFixed(1)}" cy="${(ch.y + 6).toFixed(1)}" rx="21" ry="11" fill="#3c4d63"/>`;
    s += pg([off(ch, 2, 2), off(ch, 24, 13), off(ch, 24, -8), off(ch, 2, -19)], '#4b5f78');
    /* desk */
    s += cube(p, DW, DD, DH, '#f2f5fa', '#c9d2de', '#adb8c8', 'stroke="#9aa7b8" stroke-width="0.8" stroke-opacity="0.55"');
    /* monitor */
    const mb = topPt(p, DH, 28, 12);
    s += cube(mb, 56, 13, 34, '#3a4959', '#26313e', '#1b242f');
    const a0 = off(mb, 5 * C30, 5 * S30), a1 = off(mb, 51 * C30, 51 * S30);
    s += pg([{ x: a0.x, y: a0.y - 30 }, { x: a1.x, y: a1.y - 30 }, { x: a1.x, y: a1.y - 8 }, { x: a0.x, y: a0.y - 8 }], '#bfe9e5', 'opacity="0.55"');
    s += pg([{ x: a0.x, y: a0.y - 30 }, { x: a1.x, y: a1.y - 30 }, { x: a1.x, y: a1.y - 22 }, { x: a0.x, y: a0.y - 22 }], col, 'opacity="0.9"');
    /* keyboard + papers */
    const kb = topPt(p, DH, 18, 42);
    s += pg([kb, off(kb, 38 * C30, 38 * S30), off(kb, 38 * C30 - 13 * C30, 38 * S30 + 13 * S30), off(kb, -13 * C30, 13 * S30)], '#93a3b5', 'opacity="0.55"');
    const pp = topPt(p, DH, 72, 18);
    s += pg([pp, off(pp, 24 * C30, 24 * S30), off(pp, 24 * C30 - 17 * C30, 24 * S30 + 17 * S30), off(pp, -17 * C30, 17 * S30)], '#f5c24b', 'opacity="0.7"');
    /* hit area */
    s += pg([off(p, -8, -DH - 8), off(p, DW * C30 + 6, DW * S30 - DH - 4), off(p, (DW - DD) * C30 + 8, (DW + DD) * S30 + 28), off(p, -DD * C30 - 8, DD * S30 + 20)],
      'transparent', `class="o-hit" data-office="${esc(key)}"`);
    return s;
  };

  const plant = (p) => {
    let s = cube(p, 26, 26, 18, '#2c3d33', '#243129', '#1d2721');
    s += `<ellipse cx="${(p.x + 13).toFixed(1)}" cy="${(p.y - 36).toFixed(1)}" rx="19" ry="21" fill="#3f8a5f"/>`;
    s += `<ellipse cx="${(p.x + 2).toFixed(1)}" cy="${(p.y - 26).toFixed(1)}" rx="13" ry="15" fill="#4fa371"/>`;
    s += `<ellipse cx="${(p.x + 24).toFixed(1)}" cy="${(p.y - 24).toFixed(1)}" rx="12" ry="14" fill="#357a52"/>`;
    return s;
  };

  const deskBox = (p) => ({
    x1: p.x - DD * C30 - 10, x2: p.x + DW * C30 + 10,
    y1: p.y - DH - 52, y2: p.y + (DW + DD) * S30 + 40,
  });

  const buildOffice = (geom, agentP, sel) => {
    const F = [ip(-0.9, -2.5), ip(4.6, -2.5), ip(4.6, 2.7), ip(-0.9, 2.7)];
    const WH = 190;
    let g = '';
    /* walls */
    g += pg([F[0], F[3], off(F[3], 0, -WH), off(F[0], 0, -WH)], 'url(#wL)');
    g += pg([F[0], F[1], off(F[1], 0, -WH), off(F[0], 0, -WH)], 'url(#wR)');
    g += pg([F[0], F[3], off(F[3], 0, 5), off(F[0], 0, 5)], '#22304a', 'opacity="0.85"');
    g += pg([F[0], F[1], off(F[1], 0, 5), off(F[0], 0, 5)], '#22304a', 'opacity="0.85"');
    /* MINA sign on the right wall */
    const sg = { x: F[0].x + (F[1].x - F[0].x) * 0.3, y: F[0].y + (F[1].y - F[0].y) * 0.3 };
    g += `<g transform="matrix(0.866,0.5,0,1,${sg.x.toFixed(0)},${(sg.y - 26).toFixed(0)})">`
      + `<rect x="0" y="-58" width="158" height="54" rx="10" fill="#0b1522" stroke="#2b6c78" stroke-width="2"/>`
      + `<text x="79" y="-20" text-anchor="middle" font-family="system-ui,sans-serif" font-size="26" font-weight="800" fill="#4FD1C5" letter-spacing="5">MINA</text></g>`;
    /* sticky board on the left wall */
    const bg = { x: F[0].x + (F[3].x - F[0].x) * 0.42, y: F[0].y + (F[3].y - F[0].y) * 0.42 };
    g += `<g transform="matrix(-0.866,0.5,0,1,${bg.x.toFixed(0)},${(bg.y - 92).toFixed(0)})">`
      + `<rect x="0" y="0" width="126" height="90" rx="6" fill="#e9eef6" opacity="0.94"/>`;
    ['#F5C24B', '#FF6B6B', '#57D68D', '#4FD1C5', '#F5C24B', '#8FA0B2'].forEach((c, i) => {
      g += `<rect x="${8 + (i % 3) * 38}" y="${8 + Math.floor(i / 3) * 40}" width="31" height="31" fill="${c}" opacity="0.95"/>`;
    });
    g += `</g>`;
    /* floor */
    g += pg(F, 'url(#fl)');
    for (let t = -1.5; t <= 4.8; t += 0.5) {
      const a = ip(t, -2.5), b = ip(t, 2.7), c = ip(-0.9, t), d = ip(4.6, t);
      g += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="#dbe4ff" stroke-width="0.8" opacity="0.16"/>`;
      g += `<line x1="${c.x.toFixed(1)}" y1="${c.y.toFixed(1)}" x2="${d.x.toFixed(1)}" y2="${d.y.toFixed(1)}" stroke="#dbe4ff" stroke-width="0.8" opacity="0.16"/>`;
    }
    /* agent: raised pad + glass screen behind the desk */
    const gp = agentP;
    g += pg([off(gp, -DD * C30 - 12, DD * S30 + 6), off(gp, DW * C30 + 12, DW * S30 + 6), off(gp, (DW - DD) * C30 + 12, (DW + DD) * S30 + 6), off(gp, 0, 0)], '#43589c', 'opacity="0.7"');
    const GA = off(gp, -DD * C30 - 10, DD * S30), GB = off(gp, DW * C30 + 10, DW * S30);
    g += pg([GA, GB, off(GB, 0, -104), off(GA, 0, -104)], '#8fd9f5', 'opacity="0.09"');
    g += `<line x1="${GA.x.toFixed(1)}" y1="${(GA.y - 104).toFixed(1)}" x2="${GB.x.toFixed(1)}" y2="${(GB.y - 104).toFixed(1)}" stroke="#9fdcf7" stroke-width="2" opacity="0.65"/>`;
    g += `<line x1="${GA.x.toFixed(1)}" y1="${GA.y.toFixed(1)}" x2="${GB.x.toFixed(1)}" y2="${GB.y.toFixed(1)}" stroke="#9fdcf7" stroke-width="1.4" opacity="0.4"/>`;
    [0.34, 0.67].forEach((f) => {
      const a = { x: GA.x + (GB.x - GA.x) * f, y: GA.y + (GB.y - GA.y) * f };
      g += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${a.x.toFixed(1)}" y2="${(a.y - 104).toFixed(1)}" stroke="#9fdcf7" stroke-width="1.1" opacity="0.32"/>`;
    });
    g += deskArt(gp, 'live', '__agent', false);
    /* plants */
    g += plant(ip(-0.45, 2.1));
    g += plant(ip(4.15, -0.6));
    g += plant(ip(0.15, -1.95));
    /* desks */
    geom.forEach((d) => { g += deskArt(d.p, d.st, d.k, sel === d.k); });

    /* frame on the desks, not the whole floor: the room runs past the edges */
    let x1 = 1e9, x2 = -1e9, y1 = 1e9, y2 = -1e9;
    const all = geom.map((d) => deskBox(d.p)).concat([deskBox(gp)]);
    all.forEach((b) => { x1 = Math.min(x1, b.x1); x2 = Math.max(x2, b.x2); y1 = Math.min(y1, b.y1); y2 = Math.max(y2, b.y2); });
    const vb = { x: x1 - 26, y: y1 - 74, w: x2 - x1 + 52, h: y2 - y1 + 104 };
    const svg = `<svg viewBox="${vb.x.toFixed(0)} ${vb.y.toFixed(0)} ${vb.w.toFixed(0)} ${vb.h.toFixed(0)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="مكتب مينا">
<defs>
<linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b80d6"/><stop offset="1" stop-color="#43549c"/></linearGradient>
<linearGradient id="wL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101a28"/><stop offset="1" stop-color="#0b131e"/></linearGradient>
<linearGradient id="wR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16243b"/><stop offset="1" stop-color="#0d1624"/></linearGradient>
</defs>${g}</svg>`;
    return { svg, vb };
  };

  V.office = () => {
    const desks = pickDesks();
    const o = open();
    const total = o.length, wait = o.filter((t) => t.o === 'user').length, late = o.filter(pastWake).length;
    const geom = desks.map((d, i) => {
      const row = i < 3 ? 0 : 1, col = i % 3;
      const gp = row === 0 ? ip(col * 1.58, -0.35) : ip(col * 1.58 + 0.72, 1.72);
      return Object.assign({}, d, { p: gp });
    });
    const agentP = ip(1.58, -1.78);
    if (!officeSel || !desks.some((d) => d.k === officeSel)) officeSel = (desks[0] || {}).k || null;
    const cur = geom.find((d) => d.k === officeSel) || geom[0];
    const built = buildOffice(geom, agentP, officeSel);
    const vb = built.vb;
    const lbl = (p, html, cls) => {
      const a = topPt(p, DH, DW / 2, DD / 2);
      const left = ((a.x - vb.x) / vb.w) * 100, top = ((a.y - 44 - vb.y) / vb.h) * 100;
      return `<div class="o-lbl ${cls}" style="left:${left.toFixed(2)}%;top:${top.toFixed(2)}%">${html}</div>`;
    };
    const labels = geom.map((d) => lbl(d.p,
      `<b><i></i>${esc(d.n)}</b>`, `d-${d.st}${d.k === officeSel ? ' on' : ''}`)).join('');
    const agentLbl = lbl(agentP, `<b><i></i>الوكيل</b>`, 'd-live');
    const chips = geom.map((d) => `<button class="o-chip${d.k === officeSel ? ' on' : ''}" data-office="${esc(d.k)}"><i class="d-${d.st}"></i>${esc(d.n)} <small>${nf.format(d.items.length)}</small></button>`).join('');
    const detail = cur ? (() => {
      const items = cur.items.slice().sort((a, b) => (pastWake(b) - pastWake(a)) || (Date.parse(a.l || a.c) - Date.parse(b.l || b.c)));
      return `<div class="o-detail" id="office-detail">
        <h3><span>${esc(cur.n)}</span><em>${OST[cur.st][1]} · آخر حركة ${cur.lastTouch ? esc(rel(new Date(cur.lastTouch).toISOString())) : '—'}</em></h3>
        <div class="kpi"><span><b>${nf.format(cur.items.length)}</b> مفتوحة</span><span><b>${nf.format(cur.wait)}</b> مستنية ردك</span><span><b>${nf.format(cur.late)}</b> متأخرة</span><span><b>${nf.format(cur.closed)}</b> اتقفلت ٧ أيام</span></div>
        ${items.length ? items.map((t) => rowHTML(t, { snippet: true })).join('') : '<div class="empty">مفيش شغل مفتوح في القسم ده</div>'}
      </div>`;
    })() : '';
    return `<div class="o-stats">
      <div><b>${nf.format(desks.length + 1)}</b>أقسام شغالة</div>
      <div><b>${nf.format(total)}</b>مهمة مفتوحة</div>
      <div><b>${nf.format(wait)}</b>مستنية ردك</div>
      <div><b>${nf.format(late)}</b>متأخرة</div>
    </div>
    <div class="o-wrap">${built.svg}${labels}${agentLbl}</div>
    <div class="o-chips">${chips}</div>
    ${detail}
    <div class="note">المكتب ده نفس بيانات الشاشة: كل قسم على مكتبه، والنور الأخضر معناه شغل بيتحرك دلوقتي.</div>`;
  };

  document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-office]');
    if (!d) return;
    officeSel = d.dataset.office;
    const v = document.querySelector('#v-office');
    if (v) { v.dataset.built = ''; go('office'); }
    const det = document.querySelector('#office-detail');
    if (det) det.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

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
      $('#snap').textContent = 'قراءة ' + new Date(D.g).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' القاهرة';
      if (stale) { const b = $('#offline'); b.classList.add('on'); b.textContent = `مفيش نت — دي بيانات محفوظة من ${new Date(D.g).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' })}، مش لايف.`; }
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
