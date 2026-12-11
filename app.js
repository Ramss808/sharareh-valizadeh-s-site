import { iranDay, mountCalendar } from '/calendar.js';

const main = document.querySelector('main');
const route = location.pathname;
const clock = new Intl.DateTimeFormat('fa-IR', {timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const day = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {timeZone:'Asia/Tehran',dateStyle:'full'});
const dateTime = timestamp => day.format(timestamp) + '، ساعت ' + clock.format(timestamp);
const modalityLabel = modality => modality === 'online' ? 'آنلاین' : 'حضوری';

async function api(path, data) {
  const options = data === undefined ? {} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
  };
  const response = await fetch('/api' + path, options);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), {status:response.status});
  return result;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(label, target, className = 'quiet') {
  const anchor = element('a', label, className);
  anchor.href = target;
  return anchor;
}

function notice(node, text, error = false) {
  node.textContent = text;
  node.hidden = !text;
  node.classList.toggle('error', error);
}

function createPage(title, intro = '') {
  const page = element('section', '', 'wrap page');
  page.append(element('h1', title));
  if (intro) page.append(element('p', intro));
  main.replaceChildren(page);
  document.title = title + ' | شراره ولی زاده';
  return page;
}

function renderArticleCards(container, articles) {
  container.replaceChildren(...articles.map(article => {
    const card = element('article', '', 'card');
    card.append(element('p', article.category, 'eyebrow'), element('h3', article.title),
      element('p', article.summary), link('خواندن مطلب', '/articles/' + encodeURIComponent(article.id)));
    return card;
  }));
}

async function listHomeArticles() {
  const cards = document.querySelector('#home-articles');
  try {
    const articles = await api('/articles');
    renderArticleCards(cards, articles.slice(0, 3));
  } catch {
    cards.replaceChildren(element('p', 'بارگذاری مطالب ممکن نشد. لطفاً دوباره تلاش کنید.'));
  }
}

async function bookingPage() {
  const page = createPage('گرفتن نوبت مشاوره', 'نوع جلسه را انتخاب کنید و یکی از وقت‌های آزاد تقویم را رزرو کنید.');
  const layout = element('div', '', 'page-grid');
  layout.innerHTML = `
    <div class="panel">
      <form id="booking-form">
        <fieldset><legend>نوع جلسه</legend><div class="choices">
          <label class="choice"><input type="radio" name="modality" value="in-person" checked> حضوری</label>
          <label class="choice"><input type="radio" name="modality" value="online"> آنلاین</label>
        </div></fieldset>
        <fieldset><legend>وقت‌های آزاد</legend><div id="calendar">در حال دریافت وقت‌ها…</div><div class="calendar-times" id="calendar-times" aria-live="polite"></div></fieldset>
        <div id="contact" hidden>
          <label class="field">نام و نام خانوادگی<input name="name" required minlength="2" maxlength="100" autocomplete="name"></label>
          <label class="field">شماره تماس<input name="phone" type="tel" required maxlength="26" dir="ltr" autocomplete="tel"></label>
          <p class="note">نام و شماره شما برای هماهنگی جلسه در پنل مدیر ثبت می‌شود.</p>
          <button class="btn" type="submit">ثبت نوبت</button>
        </div>
      </form>
      <div id="booking-status" class="notice" role="status" hidden></div>
    </div>
    <aside class="panel"><h2>پیش از رزرو</h2>
      <p>در نسخه خصوصی، ثبت نوبت برای آزمایش در دسترس مدیر است.</p>
      <p>تاریخ‌ها شمسی و ساعت‌ها به وقت ایران هستند.</p>
      <p>کد پیگیری را بعد از رزرو نگه دارید. هماهنگی نشانی یا شیوه برگزاری آنلاین با شماره تماس ثبت‌شده انجام می‌شود.</p>
    </aside>`;
  page.append(layout);
  const form = layout.querySelector('form');
  const calendar = layout.querySelector('#calendar');
  const contact = layout.querySelector('#contact');
  const status = layout.querySelector('#booking-status');

  const times = layout.querySelector('#calendar-times');
  let visibleMonth = null;
  let previousDate = null;
  let calendarView;

  async function refresh() {
    try {
      const slots = await api('/slots');
      const available = new Map();
      for (const {starts_at} of slots) {
        const date = iranDay(starts_at);
        if (!available.has(date)) available.set(date, []);
        available.get(date).push(starts_at);
      }

      function selectDate(date) {
        previousDate = date;
        visibleMonth = date;
        contact.hidden = true;
        times.replaceChildren(element('h3', day.format(date)));
        const hours = element('div', '', 'choices');
        for (const start of available.get(date) ?? []) {
          const label = element('label', '', 'choice');
          const input = document.createElement('input');
          input.type = 'radio';
          input.name = 'slot';
          input.value = start;
          input.addEventListener('change', () => { contact.hidden = false; });
          label.append(input, clock.format(start));
          hours.append(label);
        }
        times.append(hours);
      }

      contact.hidden = true;
      const selected = available.has(previousDate) ? previousDate : null;
      calendarView = mountCalendar(calendar, {available, selected, initialMonth:calendarView?.month ?? visibleMonth ?? slots[0]?.starts_at, onSelect:selectDate});
      if (selected !== null) selectDate(selected);
      else times.replaceChildren(element('p', slots.length ?
        'روزهای دارای وقت آزاد را انتخاب کنید.' : 'در حال حاضر وقت آزادی در تقویم ثبت نشده است.'));
    } catch (error) {
      calendar.textContent = error.message;
      times.replaceChildren();
      contact.hidden = true;
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    notice(status, '');
    try {
      const result = await api('/bookings', {...data, starts_at:Number(data.slot)});
      form.hidden = true;
      notice(status, 'نوبت ' + modalityLabel(result.modality) + ' ثبت شد. ' + dateTime(result.start));
      const reference = element('p', 'کد پیگیری');
      const code = element('bdi', result.reference);
      code.dir = 'ltr';
      status.append(reference, code);
      status.tabIndex = -1;
      status.focus();
    } catch (error) {
      if (error.status === 409) await refresh();
      notice(status, error.message, true);
    } finally { button.disabled = false; }
  });
  await refresh();
}

async function managePage() {
  const page = createPage('پنل مدیریت', 'مدیریت نوبت‌های حضوری و آنلاین و انتشار مطالب سایت.');
  const status = element('div', '', 'notice');
  status.setAttribute('role', 'status');
  status.hidden = true;
  page.append(status);
  let state;
  try {
    const {state:access} = await api('/admin/access');
    if (access === 'sign-in') {
      page.append(link('ورود با حساب مدیر', '/signin-with-chatgpt?return_to=%2Fmanage', 'btn'));
      return;
    }
    if (access !== 'unlocked') {
      const setup = access === 'setup';
      const form = element('form', '', 'panel manage-access');
      form.innerHTML = `
        <h2>${setup ? 'تعیین رمز پنل' : 'رمز ورود به پنل'}</h2>
        <label class="field">رمز عبور
          <input name="password" dir="ltr" type="password" required minlength="14" maxlength="128" autocomplete="${setup ? 'new-password' : 'current-password'}">
        </label>
        ${setup ? '<label class="field">تکرار رمز عبور<input name="confirmation" dir="ltr" type="password" required minlength="14" maxlength="128" autocomplete="new-password"></label><p class="note">رمز باید دست‌کم ۱۴ نویسه داشته باشد.</p>' : ''}
        <button class="btn" type="submit">${setup ? 'ذخیره رمز' : 'ورود به پنل'}</button>`;
      page.append(form);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const password = form.elements.password.value;
        if (setup && password !== form.elements.confirmation.value) {
          notice(status, 'رمز و تکرار آن یکسان نیستند.', true);
          return;
        }
        const submit = form.querySelector('button');
        submit.disabled = true;
        try {
          await api('/admin/session/' + (setup ? 'setup' : 'login'), {password});
          form.reset();
          await managePage();
        } catch (error) { notice(status, error.message, true); }
        finally { submit.disabled = false; }
      });
      return;
    }
    state = await api('/admin');
  } catch (error) {
    notice(status, error.message, true);
    return;
  }
  const logout = element('button', 'قفل کردن پنل', 'btn secondary small');
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    try {
      await api('/admin/session/logout', {});
      await managePage();
    } catch (error) { notice(status, error.message, true); logout.disabled = false; }
  });
  page.append(logout);
  const layout = element('div', '', 'manage-grid');
  layout.innerHTML = `
    <section class="panel"><h2>تقویم مشترک</h2>
      <form id="slot-form">
        <fieldset><legend>تاریخ شمسی جلسه</legend><div id="admin-calendar"></div></fieldset>
        <label class="field">ساعت شروع به وقت ایران
          <input name="time" type="time" required dir="ltr">
        </label>
        <p class="note" id="persian-date">مدت هر جلسه ۵۰ دقیقه است.</p>
        <button class="btn small" type="submit">افزودن وقت آزاد</button>
      </form>
      <ul class="list" id="slot-list"></ul>
    </section>
    <section class="panel"><h2>نوشتن مطلب</h2>
      <form id="article-form">
        <label class="field">عنوان<input name="title" required maxlength="120"></label>
        <label class="field">دسته‌بندی<input name="category" required maxlength="40"></label>
        <label class="field">خلاصه<textarea name="summary" required maxlength="350" rows="2"></textarea></label>
        <label class="field">متن مطلب<textarea name="body" required maxlength="14000" rows="7"></textarea></label>
        <div class="choices">
          <button class="btn small" type="submit" value="publish">انتشار مطلب</button>
          <button class="btn small secondary" type="submit" value="draft">ذخیره پیش‌نویس</button>
          <button class="btn small secondary" id="new-article" type="button" hidden>مطلب جدید</button>
        </div>
      </form>
      <ul class="list" id="article-list"></ul>
    </section>`;
  page.append(layout);
  const slotForm = layout.querySelector('#slot-form');
  const slotList = layout.querySelector('#slot-list');
  const articleForm = layout.querySelector('#article-form');
  const articleList = layout.querySelector('#article-list');
  const newArticle = layout.querySelector('#new-article');
  const time = slotForm.elements.time;
  let adminDate = null;
  mountCalendar(layout.querySelector('#admin-calendar'), {
    onSelect(date) { adminDate = date; datePreview(); }
  });
  let editingId = '';

  function selectedStart() {
    if (adminDate === null || !time.value) return NaN;
    const [hours, minutes] = time.value.split(':').map(Number);
    return adminDate + hours * 3_600_000 + minutes * 60_000;
  }

  function datePreview() {
    const start = selectedStart();
    layout.querySelector('#persian-date').textContent = Number.isFinite(start) ?
      dateTime(start) + ' · جلسه ۵۰ دقیقه‌ای' : 'مدت هر جلسه ۵۰ دقیقه است.';
  }
  time.addEventListener('input', datePreview);

  function resetArticle() {
    editingId = '';
    articleForm.reset();
    newArticle.hidden = true;
  }
  newArticle.addEventListener('click', resetArticle);

  async function mutate(button, action, message) {
    button.disabled = true;
    notice(status, '');
    try {
      await action();
      state = await api('/admin');
      render();
      notice(status, message);
    } catch (error) { notice(status, error.message, true); }
    finally { button.disabled = false; }
  }

  function render() {
    slotList.replaceChildren();
    if (!state.slots.length) slotList.append(element('li', 'هنوز وقت یا رزروی ثبت نشده است.'));
    for (const slot of state.slots) {
      const row = element('li');
      const info = element('div');
      info.append(element('strong', dateTime(slot.starts_at)));
      if (slot.reference) {
        info.append(element('p', slot.name + ' · ' + modalityLabel(slot.modality) + ' · رزروشده'));
        info.append(element('bdi', slot.phone), element('p', slot.reference, 'note'));
      } else info.append(element('p', 'آزاد'));
      const button = element('button', slot.reference ? 'لغو رزرو' : 'حذف وقت', 'btn secondary small');
      button.addEventListener('click', () => {
        if (!confirm(slot.reference ? 'رزرو لغو شود؟ این وقت دوباره آزاد می‌شود.' : 'این وقت آزاد حذف شود؟')) return;
        mutate(button, () => slot.reference ? api('/admin/bookings/cancel', {reference:slot.reference}) :
          api('/admin/slots/remove', {starts_at:slot.starts_at}), slot.reference ? 'رزرو لغو شد.' : 'وقت حذف شد.');
      });
      row.append(info, button);
      slotList.append(row);
    }
    articleList.replaceChildren();
    if (!state.articles.length) articleList.append(element('li','هنوز مطلبی از پنل وارد نشده است.'));
    for (const article of state.articles) {
      const row = element('li');
      const edit = element('button', 'ویرایش', 'btn secondary small');
      edit.addEventListener('click', () => {
        editingId = article.id;
        for (const field of ['title','category','summary','body']) articleForm.elements[field].value = article[field];
        newArticle.hidden = false;
        articleForm.elements.title.focus();
      });
      row.append(element('span', article.title + (article.published ? ' · منتشرشده' : ' · پیش‌نویس')), edit);
      articleList.append(row);
    }
  }

  slotForm.addEventListener('submit', event => {
    event.preventDefault();
    const starts_at = selectedStart();
    if (!Number.isFinite(starts_at)) {
      notice(status, 'روز و ساعت شروع را انتخاب کنید.', true);
      return;
    }
    mutate(event.submitter, async () => {
      await api('/admin/slots', {starts_at});
      slotForm.reset();
      datePreview();
    }, 'وقت آزاد به تقویم اضافه شد.');
  });
  articleForm.addEventListener('submit', event => {
    event.preventDefault();
    const published = event.submitter.value === 'publish';
    mutate(event.submitter, async () => {
      await api('/admin/articles', {...Object.fromEntries(new FormData(articleForm)), id:editingId, published});
      resetArticle();
    }, published ? 'مطلب منتشر شد.' : 'پیش‌نویس ذخیره شد.');
  });
  render();
}

if (route === '/booking') bookingPage();
else if (route === '/manage') managePage();
else if (route === '/') listHomeArticles();
