// Кабінет студії: міні-застосунок у Telegram. Дані — з функції бота (tg-alexdance?app=…),
// доступ — за підписом Telegram (initData), лише для чатів студії.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const TG = window.Telegram?.WebApp;
  const API = document.body.dataset.api;
  const view = $('#view');
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = (id) => `<svg><use href="#i-${id}"/></svg>`;

  if (TG) {
    TG.ready();
    TG.expand();
    try { TG.setHeaderColor('#0b0a10'); TG.setBackgroundColor('#0b0a10'); TG.setBottomBarColor?.('#0b0a10'); } catch { /* старі клієнти */ }
    const u = TG.initDataUnsafe?.user;
    if (u?.first_name) $('#who').textContent = `${u.first_name} · Alex Dance Studio`;
  }
  const haptic = (t = 'success') => { try { TG?.HapticFeedback?.notificationOccurred(t); } catch { /* немає */ } };

  async function api(action, extra = {}) {
    const r = await fetch(`${API}?app=${action}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ initData: TG?.initData || '', ...extra }),
    });
    const j = await r.json().catch(() => ({ ok: false, error: 'net' }));
    if (!j.ok) throw Object.assign(new Error(j.error || 'error'), { code: j.error });
    return j;
  }

  let toastT;
  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.hidden = true; }, 2600);
  }

  function fail(e) {
    if (e.code === 'auth') {
      view.innerHTML = `<div class="msg"><b>Відкрийте кабінет через бота</b><p>У чаті з @Alex_Dance_Bot — кнопка «Кабінет» зліва від поля вводу.</p></div>`;
    } else if (e.code === 'forbidden') {
      view.innerHTML = `<div class="msg"><b>Кабінет лише для студії</b><p>Цей Telegram не підключений до студії.</p></div>`;
    } else {
      view.innerHTML = `<div class="msg"><b>Не вдалося завантажити</b><p>Перевірте інтернет і спробуйте ще раз.</p><button class="btn btn--sm" id="retry" style="margin:16px auto 0">Оновити</button></div>`;
      $('#retry')?.addEventListener('click', () => show(tab));
    }
  }

  // Людина: ім'я, підпис і кнопки «подзвонити» / «написати в Telegram»
  const who = (p, note = '') => `
    <div class="who">
      <div class="who__n"><b>${esc(p.name)}</b>${note ? `<small>${note}</small>` : p.phone ? `<small>${esc(p.phone)}</small>` : ''}</div>
      <div class="who__a">
        ${p.phone ? `<a class="icon" href="tel:${esc(p.phone)}" aria-label="Подзвонити">${icon('phone')}</a>` : ''}
        ${p.username ? `<a class="icon icon--ac" href="https://t.me/${esc(p.username)}" aria-label="Написати в Telegram">${icon('tg')}</a>` : ''}
      </div>
    </div>`;

  /* ---------- Розклад на день ---------- */
  let day = '';
  async function showDay() {
    const d = await api('day', day ? { date: day } : {});
    day = d.date;
    const cards = d.items.map((x) => {
      if (x.kind === 'consult') {
        return `<article class="card cls cls--consult">
          <div class="cls__time">${x.time}<small>Zoom</small></div>
          <div><div class="cls__t">Консультація</div><div class="cls__meta">${esc(x.title)}</div>
            <div class="cls__people">${x.people.map((p) => who(p)).join('')}</div>
            ${x.zoom ? `<a class="btn btn--sm" href="${esc(x.zoom)}" target="_blank" rel="noopener" style="margin-top:8px">${icon('cam')} Відкрити Zoom</a>` : ''}
          </div></article>`;
      }
      const n = x.people.length;
      return `<article class="card cls">
        <div class="cls__time">${x.time}<small>${x.minutes} хв</small></div>
        <div><div class="cls__t">${esc(x.title)}</div>
          <div class="cls__meta"><span class="tag ${n ? '' : 'tag--mute'}">${n ? `${n} ${n === 1 ? 'людина' : n < 5 ? 'людини' : 'людей'}` : 'поки ніхто'}</span>${esc(x.who)}</div>
          ${n ? `<div class="cls__people">${x.people.map((p) => who(p, p.single ? 'разове заняття' : '')).join('')}</div>` : ''}
        </div></article>`;
    }).join('');
    view.innerHTML = `
      <div class="daybar">
        <button class="icon" data-day="${d.prev}" aria-label="Попередній день">${icon('left')}</button>
        <h1 class="h">${esc(d.label)}</h1>
        <button class="icon" data-day="${d.next}" aria-label="Наступний день">${icon('right')}</button>
      </div>
      ${d.isToday ? '' : '<button class="chip today" data-day="">Сьогодні</button>'}
      <div class="sec">${cards || '<div class="empty">Цього дня занять немає</div>'}</div>`;
    $$('[data-day]', view).forEach((b) => b.addEventListener('click', () => { day = b.dataset.day; load(showDay); }));
  }

  /* ---------- Абонементи ---------- */
  let subsGroup = 'all', subsQuery = '';
  async function showSubs() {
    const d = await api('subs');
    const total = d.list.length;
    view.innerHTML = `
      <h1 class="h">Абонементи</h1><p class="sub">Діють зараз: ${total}</p>
      <div class="sec">
        <h2 class="sec__t">Місця в групах</h2>
        <p class="sub" style="margin:-4px 0 10px">«Поза сайтом» — хто ходить, заплативши не через сайт (готівкою тощо). Оплати на сайті бот рахує сам.</p>
        ${d.groups.map((g) => `
          <div class="card seat">
            <div class="seat__top"><b>${esc(g.title)}</b><span class="tag" data-seat="${g.id}"></span></div>
            <div class="seat__row"><span>Поза сайтом</span>
              <button class="seat__btn" data-off="${g.id}" data-d="-1" aria-label="Мінус один">−</button>
              <b data-off-n="${g.id}">${g.offline}</b>
              <button class="seat__btn" data-off="${g.id}" data-d="1" aria-label="Плюс один">+</button>
            </div>
          </div>`).join('')}
      </div>
      <div class="sec">
        <label class="search">${icon('search')}<input type="search" placeholder="Ім'я або телефон" value="${esc(subsQuery)}" id="q"></label>
        <div class="chips">
          <button class="chip ${subsGroup === 'all' ? 'is-on' : ''}" data-g="all">Усі · ${total}</button>
          ${d.groups.map((g) => `<button class="chip ${subsGroup === g.id ? 'is-on' : ''}" data-g="${g.id}">${esc(g.title)} · ${g.count}</button>`).join('')}
        </div>
        <div class="list" id="subsList"></div>
      </div>`;
    const render = () => {
      const q = subsQuery.toLowerCase().replace(/\s/g, '');
      const rows = d.list.filter((s) => (subsGroup === 'all' || s.group === subsGroup) &&
        (!q || `${s.name}${s.phone}${s.username}`.toLowerCase().replace(/\s/g, '').includes(q)));
      $('#subsList').innerHTML = rows.length ? rows.map((s) => `
        <div class="item">
          <div class="item__m"><b>${esc(s.name)}</b><small>${esc(s.groupTitle)}</small></div>
          <div class="item__r">${s.status === 'cancelled' ? '<span class="tag tag--warn">скасовано</span>' : `<b>${esc(s.amount)}</b>`}<small>до ${esc(s.until)}</small></div>
          ${s.phone ? `<a class="icon" href="tel:${esc(s.phone)}" aria-label="Подзвонити">${icon('phone')}</a>` : ''}
        </div>`).join('') : '<div class="empty">Нікого не знайдено</div>';
    };
    render();
    // «Зайнято N із M» і плюс-мінус «поза сайтом»: число одразу в адмінці, сайт показує нове «Зайнято»
    const seat = (g) => {
      const tag = $(`[data-seat="${g.id}"]`, view);
      tag.textContent = g.cap ? `Зайнято ${g.taken} із ${g.cap}` : `Зайнято ${g.taken} · без ліміту`;
      tag.className = 'tag' + (g.cap && g.taken >= g.cap ? ' tag--warn' : '');
      $(`[data-off-n="${g.id}"]`, view).textContent = g.offline;
    };
    d.groups.forEach(seat);
    $$('[data-off]', view).forEach((b) => b.addEventListener('click', async () => {
      const g = d.groups.find((x) => x.id === b.dataset.off);
      const n = Math.max(0, g.offline + Number(b.dataset.d));
      if (n === g.offline) return;
      const was = { ...g };
      Object.assign(g, { offline: n, taken: g.taken + (n - g.offline) });
      seat(g);
      try {
        const r = await api('setOffline', { group: g.id, n });
        Object.assign(g, { offline: r.offline, cap: r.cap, taken: r.taken });
        seat(g);
        haptic();
      } catch {
        Object.assign(g, was);
        seat(g);
        toast('Не вдалося зберегти');
      }
    }));
    $('#q').addEventListener('input', (e) => { subsQuery = e.target.value; render(); });
    $$('[data-g]', view).forEach((b) => b.addEventListener('click', () => {
      subsGroup = b.dataset.g;
      $$('[data-g]', view).forEach((x) => x.classList.toggle('is-on', x === b));
      render();
    }));
  }

  /* ---------- Оплати ---------- */
  let ordersKind = 'all';
  const KINDS = [['all', 'Усі'], ['sub', 'Абонементи'], ['single', 'Разові'], ['consult', 'Консультації'], ['record', 'Записи'], ['event', 'Танцетерапія']];
  async function showOrders() {
    const d = await api('orders');
    view.innerHTML = `
      <div class="card total"><span>За ${esc(d.monthName)}</span><b>${esc(d.monthTotal)}</b></div>
      <div class="sec">
        <div class="chips">${KINDS.map(([k, t]) => `<button class="chip ${ordersKind === k ? 'is-on' : ''}" data-k="${k}">${t}</button>`).join('')}</div>
        <div class="list" id="ordersList"></div>
      </div>`;
    const render = () => {
      const rows = d.list.filter((o) => ordersKind === 'all' || o.kind === ordersKind);
      $('#ordersList').innerHTML = rows.length ? rows.map((o) => `
        <div class="item">
          <div class="item__m"><span class="tag">${esc(o.kindLabel)}</span><b style="margin-top:6px">${esc(o.title)}</b>
            <small>${esc(o.name)}${o.when ? ` · заняття ${esc(o.when)}` : ''}</small></div>
          <div class="item__r"><b>${esc(o.amount)}</b><small>${esc(o.at)}</small></div>
        </div>`).join('') : '<div class="empty">Оплат поки немає</div>';
    };
    render();
    $$('[data-k]', view).forEach((b) => b.addEventListener('click', () => {
      ordersKind = b.dataset.k;
      $$('[data-k]', view).forEach((x) => x.classList.toggle('is-on', x === b));
      render();
    }));
  }

  /* ---------- Консультації ---------- */
  let consults = [];
  async function showConsults() {
    const d = await api('consults');
    consults = d.list;
    const block = (title, rows) => rows.length ? `<div class="sec"><h2 class="sec__t">${title}</h2>${rows.map(card).join('')}</div>` : '';
    function card(c) {
      const when = c.at ? esc(c.label) + (c.paid ? '' : ` · чекає оплати ${esc(c.price)}`) : (c.paid ? 'Час ще не призначено' : `Заявка · ${esc(c.price)}`);
      return `<article class="card">
        <div class="cons__top">${who(c, esc(c.title)).replace('class="who"', 'class="who" style="padding:0;border:0;flex:1"')}</div>
        <p class="cons__when ${c.at ? '' : 'is-none'}">${when}</p>
        <div class="cons__actions">
          ${c.past ? '' : `<button class="btn btn--sm ${c.at ? '' : 'btn--ac'}" data-set="${c.code}">${c.at ? 'Змінити час' : 'Призначити час'}</button>`}
          ${c.at && !c.past && !c.zoom ? `<button class="btn btn--sm btn--ac" data-zoom="${c.code}">${icon('cam')} Додати Zoom</button>` : ''}
          ${c.zoom && c.paid ? `<a class="btn btn--sm" href="${esc(c.zoom)}" target="_blank" rel="noopener">${icon('cam')} Zoom</a>` : ''}
          ${!c.paid || c.past ? `<button class="btn btn--sm cons__drop" data-drop="${c.code}">Прибрати</button>` : ''}
        </div>
        ${!c.paid && !c.at ? '<p class="cons__note">Узгодьте з нею день і час (телефон вище) і натисніть «Призначити час» — бот надішле їй кнопку оплати, а після оплати — Zoom.</p>' : ''}
        ${!c.linked ? '<p class="cons__note">Вона ще не відкрила бота — отримає все, щойно відкриє. Можна подзвонити й попросити відкрити.</p>' : ''}
      </article>`;
    }
    const hint = 'Клієнтки пишуть вам в особисті з кнопки «Записатися» на сайті. Домовились про день і час — натисніть «Посилання на оплату»: бот надішле повідомлення з кнопкою оплати, перешліть його клієнтці. Після оплати вона сама отримає Zoom і нагадування.'
      + (d.zoom ? '' : ' Постійне посилання Zoom — в адмінці, «Підключення».');
    lTypes = d.types || [];
    view.innerHTML = `<h1 class="h">Консультації</h1><p class="sub">${hint}</p>`
      + (d.mono && lTypes.length ? '<button class="btn btn--ac cons__new" id="newLink">Посилання на оплату</button>' : '')
      + (consults.length
      ? block('Нові заявки', consults.filter((c) => !c.paid && !c.at)) + block('Чекають оплати', consults.filter((c) => !c.paid && c.at && !c.past))
        + block('Оплачені без часу', consults.filter((c) => c.paid && !c.at)) + block('Заплановані', consults.filter((c) => c.paid && c.at && !c.past))
        + block('Минулі', consults.filter((c) => c.past))
      : '<div class="sec"><div class="empty">Заявок і консультацій поки немає</div></div>');
    $$('[data-set]', view).forEach((b) => b.addEventListener('click', () => openSheet(consults.find((c) => c.code === b.dataset.set))));
    $$('[data-zoom]', view).forEach((b) => b.addEventListener('click', () => openZoomSheet(consults.find((c) => c.code === b.dataset.zoom))));
    $$('[data-drop]', view).forEach((b) => b.addEventListener('click', () => dropConsult(consults.find((c) => c.code === b.dataset.drop))));
    const nl = $('#newLink');
    if (nl) nl.addEventListener('click', openLinkSheet);
  }

  // Прибрати: неоплачену — скасувати (посилання на оплату перестане діяти), минулу — сховати зі списку
  async function dropConsult(c) {
    const q = c.paid ? `Сховати «${c.title}» (${c.name}) зі списку?` : `Скасувати «${c.title}» (${c.name})? Посилання на оплату перестане діяти.`;
    const yes = await new Promise((ok) => (TG?.showConfirm ? TG.showConfirm(q, ok) : ok(confirm(q))));
    if (!yes) return;
    try {
      await api('dropConsult', { code: c.code });
      haptic();
      toast(c.paid ? 'Сховано зі списку' : 'Скасовано');
      load(showConsults);
    } catch (err) {
      toast(err.code === 'paid' ? 'Оплачену майбутню консультацію прибрати не можна' : 'Не вдалося прибрати');
    }
  }

  /* «Посилання на оплату»: консультація, про яку домовились в особистих */
  let lTypes = [];
  function openLinkSheet() {
    const f = $('#lsheetForm');
    f.item.innerHTML = lTypes.map((t) => `<option value="${esc(t.id)}">${esc(t.title)} · ${esc(t.price)}</option>`).join('');
    const n = kyivNow();
    f.date.min = `${n.year}-${n.month}-${n.day}`;
    f.date.value = `${n.year}-${n.month}-${n.day}`;
    f.time.value = '';
    f.name.value = '';
    f.zoom.value = '';
    $('#lsheet').hidden = false;
  }
  const closeLinkSheet = () => { $('#lsheet').hidden = true; };
  $$('[data-close]', $('#lsheet')).forEach((b) => b.addEventListener('click', closeLinkSheet));
  $('#lsheetForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.date.value || !f.time.value) { toast('Оберіть дату й час'); return; }
    const zoom = f.zoom.value.trim();
    if (zoom && !/^https?:\/\/\S+$/.test(zoom)) { toast('Посилання на Zoom має починатися з https://'); return; }
    const [y, m, d] = f.date.value.split('-').map(Number);
    const [h, mi] = f.time.value.split(':').map(Number);
    const btn = $('button[type=submit]', f);
    btn.disabled = true;
    try {
      await api('consultLink', { item: f.item.value, at: kyivToUtc(y, m, d, h, mi), name: f.name.value.trim(), zoom });
      haptic();
      closeLinkSheet();
      toast('Готово — у чаті з ботом повідомлення з кнопкою оплати. Перешліть його клієнтці');
      load(showConsults);
    } catch (err) {
      toast(err.code === 'date' ? 'Цей час уже минув' : err.code === 'mono' ? 'Оплата mono ще не підключена' : err.code === 'pay' ? 'Банк не відповів — спробуйте ще раз' : 'Не вдалося створити');
    } finally {
      btn.disabled = false;
    }
  });

  // Київ: дата й час → мс UTC (так само, як на сервері; телефон може бути в іншому часовому поясі)
  const kyivParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function kyivToUtc(y, m, d, h, mi) {
    const want = Date.UTC(y, m - 1, d, h, mi);
    let g = want - 7200000;
    for (let i = 0; i < 3; i++) {
      const p = Object.fromEntries(kyivParts.formatToParts(new Date(g)).map((x) => [x.type, x.value]));
      g += want - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    }
    return g;
  }
  const kyivNow = () => Object.fromEntries(kyivParts.formatToParts(new Date()).map((x) => [x.type, x.value]));

  let sheetCode = '', sheetMode = 'time';
  // «Додати Zoom»: те саме вікно, але лише поле посилання (без дати й часу)
  function openZoomSheet(c) {
    sheetCode = c.code; sheetMode = 'zoom';
    const f = $('#sheetForm');
    $('#sheetTitle').textContent = 'Додати Zoom';
    $('#sheetSub').textContent = `${c.name} · ${c.title} · ${c.label}`;
    $('.row2', f).hidden = true;
    f.zoom.value = '';
    $('button[type=submit]', f).textContent = c.paid && !c.linked ? 'Зберегти й надіслати мені для пересилання' : 'Зберегти й надіслати клієнтці';
    $('.sheet__note', f).textContent = !c.paid
      ? 'Консультацію ще не оплачено — посилання збережеться, і клієнтка отримає його одразу після оплати.'
      : c.linked ? 'Клієнтка одразу отримає в боті «Посилання на Zoom», і воно буде в нагадуванні за годину.'
      : 'Клієнтка ще не в боті — бот надішле вам повідомлення з кнопкою Zoom. Перешліть його їй.';
    $('#sheet').hidden = false;
    f.zoom.focus();
  }
  function openSheet(c) {
    sheetCode = c.code; sheetMode = 'time';
    const f = $('#sheetForm');
    $('.row2', f).hidden = false;
    $('#sheetTitle').textContent = c.at ? 'Змінити час' : 'Призначити час';
    $('#sheetSub').textContent = `${c.name} · ${c.title}`;
    const n = kyivNow();
    f.date.min = `${n.year}-${n.month}-${n.day}`;
    if (c.at) {
      const p = Object.fromEntries(kyivParts.formatToParts(new Date(c.at)).map((x) => [x.type, x.value]));
      f.date.value = `${p.year}-${p.month}-${p.day}`;
      f.time.value = `${p.hour}:${p.minute}`;
    } else {
      f.date.value = `${n.year}-${n.month}-${n.day}`;
      f.time.value = '';
    }
    f.zoom.value = c.zoom || '';
    // клієнтка ще не в боті — бот надішле повідомлення вам, щоб переслали їй
    $('button[type=submit]', f).textContent = c.linked ? 'Зберегти й надіслати клієнтці' : 'Зберегти й надіслати мені для пересилання';
    $('.sheet__note', f).textContent = c.linked
      ? (c.paid ? 'Клієнтка одразу отримає в боті час і кнопку Zoom, а за годину до початку — нагадування.' : 'Клієнтка отримає в боті новий час і кнопку оплати; після оплати — Zoom і нагадування.')
      : `Клієнтка ще не в боті — бот надішле вам повідомлення з новим часом${c.paid ? ' і кнопкою Zoom' : ' і кнопкою оплати'}. Перешліть його їй.`;
    $('#sheet').hidden = false;
  }
  const closeSheet = () => { $('#sheet').hidden = true; };
  $$('[data-close]', $('#sheet')).forEach((b) => b.addEventListener('click', closeSheet));
  $('#sheetForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (sheetMode === 'zoom') {
      const z = f.zoom.value.trim();
      if (!/^https?:\/\/\S+$/.test(z)) { toast('Вставте посилання на Zoom (починається з https://)'); return; }
      const zb = $('button[type=submit]', f);
      zb.disabled = true;
      try {
        const r = await api('setZoom', { code: sheetCode, zoom: z });
        haptic();
        closeSheet();
        toast(r.sent ? 'Надіслано клієнтці посилання на Zoom' : r.forwarded ? 'Повідомлення з Zoom — у чаті з ботом. Перешліть його клієнтці' : 'Збережено — клієнтка отримає Zoom після оплати');
        load(showConsults);
      } catch (err) {
        toast('Не вдалося зберегти');
      } finally {
        zb.disabled = false;
      }
      return;
    }
    if (!f.date.value || !f.time.value) { toast('Оберіть дату й час'); return; }
    const zoom = f.zoom.value.trim();
    if (zoom && !/^https?:\/\/\S+$/.test(zoom)) { toast('Посилання на Zoom має починатися з https://'); return; }
    const [y, m, d] = f.date.value.split('-').map(Number);
    const [h, mi] = f.time.value.split(':').map(Number);
    const btn = $('button[type=submit]', f);
    btn.disabled = true;
    try {
      const r = await api('setConsult', { code: sheetCode, at: kyivToUtc(y, m, d, h, mi), zoom });
      haptic();
      closeSheet();
      toast(r.forwarded ? 'Готово — повідомлення в чаті з ботом. Перешліть його клієнтці'
        : r.pay ? (r.sent ? 'Надіслано клієнтці кнопку оплати' : 'Збережено — кнопку оплати отримає, щойно відкриє бота')
        : r.sent ? 'Збережено й надіслано клієнтці' : 'Збережено — клієнтка отримає, щойно відкриє бота');
      load(showConsults);
    } catch (err) {
      toast(err.code === 'date' ? 'Ця дата вже минула' : err.code === 'pay' ? 'Банк не відповів — спробуйте ще раз' : 'Не вдалося зберегти');
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------- коли бот прибирає з чату групи: два правила під кожним чатом ---------- */
  const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const daysWord = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 11 || n % 100 > 14) ? 'дні' : 'днів');
  // дата «день місяця» через n днів після 1 січня/лютого звичайного року — лише для прикладу під полем
  const exampleDate = (month, day) => { const x = new Date(2027, month, day); return `${x.getDate()} ${MONTHS[x.getMonth()]}`; };
  const hours = (h) => Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === h ? 'selected' : ''}>${i}:00</option>`).join('');
  function kickHtml(c) {
    const k = c.kick || { sub: 3, single: 1, hour: 12 };
    const row = (key, title, n, min, tail) => `
      <label class="field"><span>${title}</span>
        <select class="select" data-k="${key}"><option value="on" ${n === null ? '' : 'selected'}>Видаляти з чату</option><option value="off" ${n === null ? 'selected' : ''}>Не видаляти</option></select></label>
      <div class="kick__n" data-kn="${key}">через <input type="number" inputmode="numeric" min="${min}" max="31" value="${n ?? min}" data-kd="${key}" aria-label="Скільки днів"> <span data-kw="${key}"></span> ${tail}</div>
      <p class="sub" data-kh="${key}"></p>`;
    return `
      <div class="kick" data-kick="${c.id}" ${c.group ? '' : 'hidden'}>
        ${row('sub', 'Не продовжили абонемент', k.sub, 3, 'після кінця місяця')}
        ${row('single', 'Минуло разове заняття', k.single, 1, `о <select class="select" data-khour aria-label="О котрій годині">${hours(k.hour)}</select>`)}
      </div>`;
  }
  // Підказка під кожним правилом — простими словами, з прикладом дати
  function kickHints(box) {
    for (const key of ['sub', 'single']) {
      const on = $(`[data-k="${key}"]`, box).value === 'on';
      const n = Number($(`[data-kd="${key}"]`, box).value) || 0;
      $(`[data-kn="${key}"]`, box).hidden = !on;
      $(`[data-kw="${key}"]`, box).textContent = daysWord(n);
      $(`[data-kh="${key}"]`, box).textContent = key === 'sub'
        ? (on ? `Наприклад, за лютий не заплатили — бот прибере ${exampleDate(1, 1 + n)}. Лише тих, хто зайшов за посиланням бота: кого додали самі, не чіпає.`
          : 'За несплату бот нікого не прибирає. Місце в групі однаково звільняється 4-го.')
        : (on ? `Наприклад, заняття було 10 січня — бот прибере ${exampleDate(0, 10 + n)} о ${$('[data-khour]', box).value}:00. Усіх, хто купив разове на сайті; хто з абонементом — лишається.`
          : 'Після разового заняття людина лишається в чаті.');
    }
  }
  // Правило з полів; невірне число — null і підказка
  function kickOf(box) {
    const get = (key) => ($(`[data-k="${key}"]`, box).value === 'on' ? Number($(`[data-kd="${key}"]`, box).value) : null);
    const sub = get('sub'), single = get('single');
    const bad = (n, min) => n !== null && !(Number.isInteger(n) && n >= min && n <= 31);
    if (bad(sub, 3)) { toast('Абонемент: від 3 до 31 дня. До 4-го ще можна оплатити'); return null; }
    if (bad(single, 1)) { toast('Разове: від 1 до 31 дня'); return null; }
    return { sub, single, hour: Number($('[data-khour]', box).value) };
  }

  /* ---------- Ще: написати групі, записи, чати груп, сайт ---------- */
  // Можна вибрати кілька груп; «Усім» — окремо (знімає інші)
  let sendGroups = new Set();
  async function showMore() {
    const [subs, recs, chats] = await Promise.all([api('subs'), api('records'), api('chats')]);
    // Скільки різних людей отримає: людина з кількох вибраних груп — один раз
    const people = (set) => new Set(subs.list
      .filter((s) => set.has('all') || set.has(s.group))
      .map((s) => `${s.name}|${s.phone}|${s.username}`)).size;
    view.innerHTML = `
      <h1 class="h">Написати групі</h1>
      <p class="sub">Повідомлення прийде в бот усім, у кого діє абонемент.</p>
      <div class="sec">
        <div class="chips">
          ${subs.groups.map((g) => `<button class="chip ${sendGroups.has(g.id) ? 'is-on' : ''}" data-sg="${g.id}">${esc(g.title)} · ${g.count}</button>`).join('')}
          <button class="chip ${sendGroups.has('all') ? 'is-on' : ''}" data-sg="all">Усім · ${people(new Set(['all']))}</button>
        </div>
        <p class="sub" id="sgWho">Можна вибрати кілька груп</p>
        <label class="field"><span>Текст</span><textarea id="sgText" placeholder="Наприклад: сьогодні заняття о 19:30"></textarea></label>
        <button class="btn btn--ac" id="sgSend" style="margin-top:12px">Надіслати</button>
      </div>
      <div class="sec">
        <h1 class="h">Записи</h1>
        <p class="sub">Щоб додати відео, надішліть його боту в чат і виберіть запис. Хто оплатив, отримає його одразу й лише для себе — переслати чи зберегти не вийде.</p>
        <button class="btn btn--ac" id="addVideo" style="margin-top:12px">${icon('cam')} Додати відео</button>
        ${recs.list.map((r) => `
          <div class="card" style="margin-top:12px">
            <b>${esc(r.title)}</b> ${r.files.length ? `<span class="tag">${r.files.length} ${r.files.length === 1 ? 'файл' : r.files.length < 5 ? 'файли' : 'файлів'}</span>` : '<span class="tag tag--warn">немає відео</span>'}
            ${r.files.map((f, i) => `
              <div class="recfile" style="display:flex;align-items:center;gap:10px;margin-top:10px">
                <span class="sub" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${i + 1}. ${esc(f.name)}</span>
                <button class="btn btn--sm" data-delfile="${r.id}|${esc(f.uid)}">Прибрати</button>
              </div>`).join('')}
            ${r.files.length ? `<button class="btn btn--sm" data-preview="${r.id}" style="margin-top:10px">Переглянути, як у клієнтки</button>` : ''}
          </div>`).join('')}
      </div>
      <div class="sec">
        <h1 class="h">Чати груп</h1>
        <p class="sub">Після оплати на сайті бот дає особисте посилання в чат групи. Кого й коли прибирати з чату — виберіть під кожним чатом.</p>
        ${chats.chats.map((c) => {
          const ok = c.admin && c.invite && c.restrict;
          const tag = !ok ? '<span class="tag tag--warn">немає прав</span>'
            : c.group ? '<span class="tag">бот керує чатом</span>' : '<span class="tag tag--warn">виберіть групу</span>';
          const need = !c.admin ? 'зробіть бота адміністратором'
            : 'увімкніть боту ' + [!c.invite && '«Запрошувати за посиланням»', !c.restrict && '«Блокувати учасників»'].filter(Boolean).join(' і ');
          return `
          <div class="card" style="margin-top:12px">
            <b>${esc(c.title)}</b> ${tag}
            ${ok ? `
              <label class="field"><span>Група</span>
                <select class="select" data-chatgroup="${c.id}">
                  <option value="">— виберіть групу —</option>
                  ${chats.groups.map((g) => `<option value="${g.id}" ${g.id === c.group ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}
                </select></label>
              ${kickHtml(c)}
              <button class="btn btn--sm" data-savechat="${c.id}" style="margin-top:10px">Зберегти</button>`
            : `<p class="sub" style="margin-top:6px">Щоб вибрати групу, ${need}.</p>`}
          </div>`;
        }).join('')}
        <div class="card" style="margin-top:12px">
          <b>${chats.chats.length ? 'Підключити ще чат' : 'Як підключити чат'}</b>
          <p class="sub" style="margin-top:6px">Додайте @Alex_Dance_Bot у чат групи <b>адміністратором</b> з дозволами «Запрошувати за посиланням» і «Блокувати учасників». Чат з'явиться тут — виберіть, до якої групи він належить.</p>
        </div>
      </div>
      <div class="sec">
        <h1 class="h">Сайт</h1>
        <p class="sub">Групи, розклад, ціни, вільні години консультацій, тексти й фото — в адмінці. Сайт і бот одразу беруть нове.</p>
        <button class="btn" id="openAdmin" style="margin-top:12px">Відкрити адмінку</button>
      </div>`;
    const mark = () => {
      $$('[data-sg]', view).forEach((x) => x.classList.toggle('is-on', sendGroups.has(x.dataset.sg)));
      const n = people(sendGroups);
      $('#sgWho').textContent = sendGroups.size ? `Отримають: ${n} ${n === 1 ? 'людина' : n > 1 && n < 5 ? 'людини' : 'людей'}` : 'Можна вибрати кілька груп';
    };
    $$('[data-sg]', view).forEach((b) => b.addEventListener('click', () => {
      const g = b.dataset.sg;
      if (g === 'all') sendGroups = sendGroups.has('all') ? new Set() : new Set(['all']);
      else {
        sendGroups.delete('all');
        if (sendGroups.has(g)) sendGroups.delete(g); else sendGroups.add(g);
      }
      mark();
    }));
    mark();
    $('#sgSend').addEventListener('click', () => {
      const text = $('#sgText').value.trim();
      if (!sendGroups.size) { toast('Оберіть групу'); return; }
      if (!text) { toast('Напишіть текст'); return; }
      const n = people(sendGroups);
      if (!n) { toast('У цій групі поки немає нікого з абонементом'); return; }
      const go = async (yes) => {
        if (!yes) return;
        try {
          const r = await api('send', { groups: [...sendGroups], text });
          haptic();
          $('#sgText').value = '';
          toast(`Надіслано: ${r.sent}`);
        } catch { toast('Не вдалося надіслати'); }
      };
      const q = `Надіслати повідомлення ${n} ${n === 1 ? 'людині' : 'людям'}?`;
      if (TG?.showConfirm) TG.showConfirm(q, go); else go(confirm(q));
    });
    $$('[data-kick]', view).forEach((box) => {
      kickHints(box);
      box.addEventListener('input', () => kickHints(box));
      box.addEventListener('change', () => kickHints(box));
      const sel = $(`[data-chatgroup="${box.dataset.kick}"]`, view);
      sel.addEventListener('change', () => { box.hidden = !sel.value; });
    });
    $$('[data-savechat]', view).forEach((b) => b.addEventListener('click', async () => {
      const chatId = Number(b.dataset.savechat);
      const group = $(`[data-chatgroup="${chatId}"]`, view).value;
      const kick = group ? kickOf($(`[data-kick="${chatId}"]`, view)) : undefined;
      if (kick === null) return;
      b.disabled = true;
      try {
        let r = await api('bindChat', { chatId, group, kick });
        // за новим правилом когось треба прибрати вже зараз — спершу питаємо
        if (r.confirm) {
          const names = r.confirm.slice(0, 3).map((n) => n.slice(0, 40)).join(', ') + (r.confirm.length > 3 ? ` і ще ${r.confirm.length - 3}` : ''); // вікно Telegram — до 256 знаків
          const q = `За цим правилом бот прибере з чату вже зараз: ${names}. Зберегти?`;
          const yes = await new Promise((ok) => (TG?.showConfirm ? TG.showConfirm(q, ok) : ok(confirm(q))));
          if (!yes) return;
          r = await api('bindChat', { chatId, group, kick, sure: true });
        }
        haptic();
        toast(!group ? 'Чат відв’язано від групи' : r.sent ? `Збережено. Особисті запрошення надіслано: ${r.sent}` : 'Збережено');
        load(showMore);
      } catch (e) {
        toast(e.code === 'rights' ? 'Боту бракує прав адміністратора в цьому чаті' : 'Не вдалося зберегти');
      } finally { b.disabled = false; }
    }));
    // Відео великі, тож завантажують їх у чат з ботом, а не сюди: закриваємо кабінет і підказуємо
    $('#addVideo', view)?.addEventListener('click', () => {
      const go = () => { if (TG?.close) TG.close(); };
      const q = 'Надішліть відео в чат з ботом (скріпка → відео), і бот спитає, до якого запису. Перейти в чат?';
      if (TG?.showConfirm) TG.showConfirm(q, (yes) => yes && go()); else toast('Надішліть відео в чат з ботом — бот спитає, до якого запису');
    });
    $$('[data-preview]', view).forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await api('previewRecord', { id: b.dataset.preview }); haptic(); toast('Надіслано вам у чат з ботом'); }
      catch { toast('Не вдалося надіслати'); } finally { b.disabled = false; }
    }));
    $$('[data-delfile]', view).forEach((b) => b.addEventListener('click', () => {
      const [id, uid] = b.dataset.delfile.split('|');
      const go = async (yes) => {
        if (!yes) return;
        try { await api('delRecFile', { id, uid }); haptic(); toast('Прибрано'); load(showMore); }
        catch { toast('Не вдалося прибрати'); }
      };
      const q = 'Прибрати цей файл із запису? Нові покупниці його не отримають, у тих, хто вже отримав, лишиться.';
      if (TG?.showConfirm) TG.showConfirm(q, go); else go(confirm(q));
    }));
    $('#openAdmin', view)?.addEventListener('click', () => {
      const url = 'https://platform-one-bay.vercel.app';
      if (TG?.openLink) TG.openLink(url); else window.open(url, '_blank', 'noopener');
    });
  }

  /* ---------- вкладки ---------- */
  const SCREENS = { day: showDay, subs: showSubs, orders: showOrders, consults: showConsults, more: showMore };
  let tab = 'day';
  async function load(fn) {
    if (!view.children.length) view.innerHTML = '<div class="load">Завантаження…</div>';
    try { await fn(); } catch (e) { fail(e); }
  }
  function show(name) {
    tab = name;
    $$('.tab').forEach((b) => b.classList.toggle('is-on', b.dataset.tab === name));
    view.innerHTML = '<div class="load">Завантаження…</div>';
    window.scrollTo(0, 0);
    load(SCREENS[name]);
  }
  $$('.tab').forEach((b) => b.addEventListener('click', () => { try { TG?.HapticFeedback?.selectionChanged(); } catch { /* немає */ } show(b.dataset.tab); }));
  show(SCREENS[location.hash.slice(1)] ? location.hash.slice(1) : 'day');
})();
