import { iranDay, mountCalendar } from '/calendar.js';

const main = document.querySelector('main');
const route = location.pathname;
const contactWidget = document.querySelector('#contact-widget');
document.addEventListener('click', event => {
  if (contactWidget.open && !contactWidget.contains(event.target)) contactWidget.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && contactWidget.open) {
    contactWidget.open = false;
    contactWidget.querySelector('summary').focus();
  }
});
const clock = new Intl.DateTimeFormat('fa-IR', {timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const day = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {timeZone:'Asia/Tehran',dateStyle:'full'});
const dateTime = timestamp => day.format(timestamp) + '، ساعت ' + clock.format(timestamp);
const modalityLabels = {online:'آنلاین','in-person':'حضوری',phone:'تلفنی','couples-in-person':'زوج حضوری'};
const faNumber = new Intl.NumberFormat('fa-IR');
const priceLabel = rial => faNumber.format(rial / 10) + ' تومان';
const durationLabel = minutes => faNumber.format(minutes) + ' دقیقه';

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
  const page = createPage('گرفتن نوبت مشاوره', 'نوع جلسه و یکی از وقت‌های آزاد تقویم را انتخاب کنید.');
  const layout = element('div', '', 'page-grid');
  layout.innerHTML = `
    <div class="panel">
      <form id="booking-form">
        <fieldset id="service-fieldset"><legend>نوع جلسه</legend><div class="service-options" id="service-options"></div></fieldset>
        <fieldset id="availability-fieldset"><legend>روز و ساعت</legend><p id="calendar-status" class="note" role="status">در حال دریافت وقت‌ها…</p><div id="calendar"></div><div class="calendar-times" id="calendar-times" hidden></div></fieldset>
        <section id="selected-appointment" hidden aria-label="خلاصه نوبت">
          <div class="notice">
            <strong id="checkout-time"></strong>
            <p id="checkout-fee"></p>
          </div>
          <fieldset id="contact" hidden><legend>اطلاعات تماس</legend>
            <label class="field">نام و نام خانوادگی<input name="name" required minlength="2" maxlength="100" autocomplete="name"></label>
            <label class="field">شماره همراه ایرانی<input name="phone" type="tel" required maxlength="26" dir="ltr" autocomplete="tel"></label>
            <p class="note">نام و شماره شما برای هماهنگی جلسه در پنل مدیر ثبت می‌شود.</p>
            <button class="btn" type="submit">ادامه و پرداخت با زرین‌پال</button>
          </fieldset>
        </section>
      </form>
      <div id="booking-status" class="notice" role="status" hidden></div>
    </div>
    <aside class="panel"><h2>پیش از رزرو</h2>
      <p id="checkout-mode" hidden></p>
      <p>تاریخ‌ها شمسی و ساعت‌ها به وقت ایران هستند. ساعت شروع هر روز از ۸:۰۰ تا ۲۲:۰۰ است. هر نوبت یک ساعت کامل از تقویم مشترک را می‌گیرد.</p>
      <p>وقت هنگام پرداخت موقتاً نگه داشته می‌شود. نوبت پس از تأیید پرداخت قطعی می‌شود.</p>
    </aside>`;
  page.append(layout);
  const form = layout.querySelector('form');
  const calendar = layout.querySelector('#calendar');
  const calendarStatus = layout.querySelector('#calendar-status');
  const availabilityFieldset = layout.querySelector('#availability-fieldset');
  const summary = layout.querySelector('#selected-appointment');
  const selectedTime = layout.querySelector('#checkout-time');
  const button = form.querySelector('button[type=submit]');
  const contact = layout.querySelector('#contact');
  const status = layout.querySelector('#booking-status');
  const mode = layout.querySelector('#checkout-mode');
  const amount = layout.querySelector('#checkout-fee');
  const serviceFieldset = layout.querySelector('#service-fieldset');
  const checkout = await api('/checkout').catch(() => null);
  if (!checkout?.services) {
    notice(calendarStatus, 'دریافت تعرفه‌ها و وقت‌های آزاد ممکن نشد. صفحه را دوباره بارگذاری کنید.', true);
    return;
  }
  contact.hidden = !checkout.enabled;
  contact.disabled = !checkout.enabled;
  if (!checkout.enabled) notice(status, 'درگاه پرداخت هنوز فعال نیست. انتخاب روز و ساعت در این حالت نوبت را ثبت نمی‌کند.');
  if (checkout.sandbox && checkout.enabled) notice(mode, 'این پرداخت آزمایشی است و پیامکی ارسال نمی‌شود.');
  const options = layout.querySelector('#service-options');
  for (const [key, service] of Object.entries(checkout.services)) {
    const label = element('label', '', 'choice service-option');
    const control = document.createElement('input');
    control.type = 'radio';
    control.name = 'modality';
    control.value = key;
    control.checked = key === 'in-person';
    const details = element('span', '', 'service-description');
    details.append(element('strong', service.label),
      element('span', durationLabel(service.minutes) + ' · ' + priceLabel(service.amount)));
    label.append(control, details);
    options.append(label);
  }
  function showSelection(start) {
    const service = checkout.services[form.elements.modality.value];
    selectedTime.textContent = dateTime(start);
    amount.textContent = service.label + ' · ' + durationLabel(service.minutes) + ' · ' + priceLabel(service.amount);
    summary.hidden = false;
  }

  const times = layout.querySelector('#calendar-times');
  let visibleMonth = null;
  let previousDate = null;
  let calendarView;
  let refreshId = 0;

  async function refresh() {
    const requestId = ++refreshId;
    const modality = form.elements.modality.value;
    notice(calendarStatus, 'در حال دریافت وقت‌ها…');
    calendar.hidden = false;
    calendar.replaceChildren();
    times.hidden = true;
    times.replaceChildren();
    summary.hidden = true;
    try {
      const slots = await api('/slots?modality=' + encodeURIComponent(modality));
      if (requestId !== refreshId) return;
      const available = new Map();
      for (const {starts_at} of slots) {
        const date = iranDay(starts_at);
        if (!available.has(date)) available.set(date, []);
        available.get(date).push(starts_at);
      }

      function selectDate(date, focus = true) {
        previousDate = date;
        visibleMonth = date;
        summary.hidden = true;
        calendar.hidden = true;
        calendarStatus.hidden = true;
        times.hidden = false;
        const heading = element('h3', day.format(date));
        heading.tabIndex = -1;
        const back = element('button', 'تغییر روز', 'btn secondary small');
        back.type = 'button';
        back.addEventListener('click', () => {
          previousDate = null;
          times.hidden = true;
          times.replaceChildren();
          summary.hidden = true;
          calendar.hidden = false;
          notice(calendarStatus, 'یکی از روزهای دارای وقت آزاد را انتخاب کنید.');
          calendar.querySelector('[aria-pressed="true"]')?.focus();
        });
        const bar = element('div', '', 'calendar-header');
        bar.append(heading, back);
        times.replaceChildren(bar, element('p', 'ساعت آزاد را انتخاب کنید.', 'note'));
        const hours = element('div', '', 'choices');
        for (const start of available.get(date) ?? []) {
          const label = element('label', '', 'choice');
          const input = document.createElement('input');
          input.type = 'radio';
          input.name = 'slot';
          input.value = start;
          input.required = true;
          input.addEventListener('change', () => showSelection(start));
          label.append(input, clock.format(start));
          hours.append(label);
        }
        times.append(hours);
        if (focus) heading.focus();
      }

      const selected = available.has(previousDate) ? previousDate : null;
      calendarView = mountCalendar(calendar, {available, selected, initialMonth:calendarView?.month ?? visibleMonth ?? slots[0]?.starts_at, onSelect:selectDate});
      notice(calendarStatus, slots.length ? 'یکی از روزهای دارای وقت آزاد را انتخاب کنید.' :
        'برای این نوع جلسه هنوز وقت آزادی در تقویم نیست.');
      if (selected !== null) selectDate(selected, false);
    } catch (error) {
      if (requestId === refreshId) notice(calendarStatus, error.message, true);
    }
  }

  serviceFieldset.addEventListener('change', () => {
    if (checkout.enabled) notice(status, '');
    refresh();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!checkout.enabled || button.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    button.disabled = true;
    serviceFieldset.disabled = true;
    availabilityFieldset.disabled = true;
    notice(status, 'در حال اتصال به زرین‌پال…');
    try {
      const result = await api('/bookings', {...data, starts_at:Number(data.slot)});
      location.assign(result.redirect);
      return;
    } catch (error) {
      if (error.status === 409) await refresh();
      notice(status, error.message, true);
      button.disabled = false;
      serviceFieldset.disabled = false;
      availabilityFieldset.disabled = false;
    }
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    button.disabled = false;
    serviceFieldset.disabled = false;
    availabilityFieldset.disabled = false;
    if (checkout.enabled) notice(status, '');
    refresh();
  });
  await refresh();
}

async function managePage() {
  const page = createPage('پنل مدیریت', 'مدیریت تقویم جلسات و انتشار مطالب سایت.');
  const status = element('div', '', 'notice');
  status.setAttribute('role', 'status');
  status.hidden = true;
  page.append(status);
  let state;
  try {
    const {state:access} = await api('/admin/access');
    if (access === 'access-denied') {
      notice(status, 'این حساب در Cloudflare Access اجازه دسترسی به پنل را ندارد.', true);
      return;
    }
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
      <div id="booking-readiness" class="notice" role="status"></div>
      <form id="slot-form">
        <fieldset><legend>تاریخ شمسی جلسه</legend><div id="admin-calendar"></div></fieldset>
        <label class="field">ساعت شروع به وقت ایران
          <select name="time" required>
            <option value="">انتخاب ساعت</option>
            ${Array.from({length:15}, (_, index) => {
              const hour = index + 8;
              return '<option value="' + hour + '">' + faNumber.format(hour) + ':۰۰</option>';
            }).join('')}
          </select>
        </label>
        <label class="field">حداکثر مدت قابل رزرو از این ساعت
          <select name="length_minutes">
            <option value="60">۶۰ دقیقه، مناسب همه جلسات</option>
            <option value="45">۴۵ دقیقه، مناسب جلسات فردی</option>
          </select>
        </label>
        <p class="note" id="persian-date">روز و ساعت شروع را انتخاب کنید.</p>
        <div class="choices">
          <button class="btn small" type="submit" value="capacity">ثبت مدت قابل رزرو</button>
          <button class="btn small secondary" type="submit" value="close">بستن این ساعت</button>
        </div>
      </form>
      <ul class="list" id="slot-list"></ul>
      <h3>ساعت‌های بسته</h3>
      <ul class="list" id="closed-slots"></ul>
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
    </section>
    <section class="panel" id="payment-review" hidden><h2>پرداخت‌های نیازمند رسیدگی</h2>
      <p>پرداخت تأیید شده است اما وقت قطعی نشده است. رسید درگاه و شماره مراجع برای پیگیری در دسترس‌اند.</p>
      <ul class="list" id="payment-reviews"></ul>
    </section>
    <section class="panel" id="payment-pending" hidden><h2>پرداخت‌های در انتظار تأیید</h2>
      <ul class="list" id="pending-list"></ul>
    </section>`;
  page.append(layout);
  const slotForm = layout.querySelector('#slot-form');
  const slotList = layout.querySelector('#slot-list');
  const closedSlots = layout.querySelector('#closed-slots');
  const articleForm = layout.querySelector('#article-form');
  const articleList = layout.querySelector('#article-list');
  const reviewPanel = layout.querySelector('#payment-review');
  const paymentReviews = layout.querySelector('#payment-reviews');
  const pendingPanel = layout.querySelector('#payment-pending');
  const pendingList = layout.querySelector('#pending-list');
  const newArticle = layout.querySelector('#new-article');
  const time = slotForm.elements.time;
  const length = slotForm.elements.length_minutes;
  let adminDate = null;
  mountCalendar(layout.querySelector('#admin-calendar'), {
    onSelect(date) { adminDate = date; datePreview(); }
  });
  let editingId = '';

  function selectedStart() {
    if (adminDate === null || !time.value) return NaN;
    return adminDate + Number(time.value) * 3_600_000;
  }

  function datePreview() {
    const start = selectedStart();
    layout.querySelector('#persian-date').textContent = Number.isFinite(start) ?
      dateTime(start) + ' · حداکثر ' + durationLabel(Number(length.value)) : 'روز و ساعت شروع را انتخاب کنید.';
  }
  time.addEventListener('input', datePreview);
  length.addEventListener('change', datePreview);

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
      const result = await action();
      state = await api('/admin');
      render();
      notice(status, typeof message === 'function' ? message(result) : message);
    } catch (error) { notice(status, error.message, true); }
    finally { button.disabled = false; }
  }

  function render() {
    const readiness = layout.querySelector('#booking-readiness');
    const {enabled, sandbox, available45, available60} = state.readiness;
    readiness.replaceChildren(
      element('p', enabled ? (sandbox ? 'درگاه در حالت آزمایشی است.' : 'درگاه برای رزرو واقعی فعال است.') :
        'درگاه پرداخت هنوز برای رزرو فعال نیست.'),
      element('p', available45 ? 'وقت‌های آزاد: جلسه فردی ' + faNumber.format(available45) + ' · زوج حضوری ' +
        faNumber.format(available60) : 'در بازه فعلی ساعت آزادی وجود ندارد.')
    );
    closedSlots.replaceChildren();
    const closedStarts = new Set(state.closed.map(item => item.starts_at));
    for (const start of closedStarts) {
      const row = element('li');
      const reopen = element('button', 'باز کردن ساعت', 'btn secondary small');
      reopen.addEventListener('click', () => mutate(reopen, () => api('/admin/slots/reopen', {starts_at:start}), 'ساعت به تقویم برگشت.'));
      row.append(element('strong', dateTime(start)), reopen);
      closedSlots.append(row);
    }
    if (!closedStarts.size) closedSlots.append(element('li', 'هیچ ساعتی دستی بسته نشده است.'));
    slotList.replaceChildren();
    if (!state.slots.some(slot => !closedStarts.has(slot.starts_at))) slotList.append(element('li', 'هنوز رزرو یا ساعت با تنظیم اختصاصی ثبت نشده است.'));
    for (const slot of state.slots) {
      if (closedStarts.has(slot.starts_at)) continue;
      const row = element('li');
      const info = element('div');
      info.append(element('strong', dateTime(slot.starts_at)));
      if (slot.reference) {
        const label = slot.mode === 'sandbox' ? 'رزرو آزمایشی' : 'رزرو قطعی';
        info.append(element('p', slot.name + ' · ' + modalityLabels[slot.modality] + ' · ' + durationLabel(slot.duration_minutes) + ' · ' + label));
        info.append(element('bdi', slot.phone), element('p', slot.reference, 'note'));
        if (slot.mode === 'live') {
          info.append(element('p','رسید زرین‌پال: ' + slot.gateway_ref,'note'));
          const statuses = {queued:'در صف',sending:'در حال ارسال',submitted:'تحویل به سرویس',failed:'خطای ارسال',uncertain:'نیازمند بررسی'};
          const entries = state.sms.filter(item => item.booking_ref === slot.reference);
          for (const {recipient,state:delivery} of entries) {
            info.append(element('p', (recipient === 'customer' ? 'پیامک مراجع' : 'پیامک مدیر') + ' · ' + statuses[delivery], 'note'));
          }
          if (entries.some(item => item.state === 'failed' || item.state === 'queued')) {
            const retry = element('button','بررسی و تلاش دوباره پیامک','btn secondary small');
            retry.addEventListener('click', () => mutate(retry, () => api('/admin/sms/retry', {reference:slot.reference}), 'وضعیت ارسال پیامک به‌روز شد.'));
            info.append(retry);
          }
          info.append(element('p','لغو این رزرو از مسیر رسیدگی مالی انجام می‌شود.','note'));
        }
      } else info.append(element('p', (slot.held ? 'در انتظار پرداخت' : 'زمان شروع') + ' · حداکثر ' + durationLabel(slot.length_minutes)));
      row.append(info);
      if (!slot.held && slot.mode !== 'live') {
        const button = element('button', slot.reference ? 'لغو رزرو' : 'بستن ساعت', 'btn secondary small');
        button.addEventListener('click', () => {
          if (!confirm(slot.reference ? 'رزرو لغو شود؟ این وقت دوباره آزاد می‌شود.' : 'این ساعت از دسترس مراجعان خارج شود؟')) return;
          mutate(button, () => slot.reference ? api('/admin/bookings/cancel', {reference:slot.reference}) :
            api('/admin/slots/remove', {starts_at:slot.starts_at}), slot.reference ? 'رزرو لغو شد.' : 'ساعت بسته شد.');
        });
        row.append(button);
      }
      slotList.append(row);
    }
    reviewPanel.hidden = !state.reviews.length;
    paymentReviews.replaceChildren();
    for (const payment of state.reviews) {
      const row = element('li');
      const info = element('div');
      info.append(element('strong', dateTime(payment.starts_at)), element('p', payment.name), element('bdi',payment.phone),
        element('p','کد پیگیری: ' + payment.id,'note'),
        element('p','رسید زرین‌پال: ' + payment.gateway_ref,'note'),
        element('p','مبلغ: ' + new Intl.NumberFormat('fa-IR').format(payment.amount_rial / 10) + ' تومان','note'));
      row.append(info);
      paymentReviews.append(row);
    }
    pendingPanel.hidden = !state.pending.length;
    pendingList.replaceChildren();
    for (const payment of state.pending) {
      const row = element('li');
      const info = element('div');
      info.append(element('strong', dateTime(payment.starts_at)), element('p', payment.id, 'note'));
      if (payment.mode === 'sandbox') info.append(element('p','آزمایشی','note'));
      if (payment.hold_until <= Date.now()) info.append(element('p','مهلت نگه‌داری وقت تمام شده است.','note'));
      const verify = element('button','استعلام از زرین‌پال','btn secondary small');
      verify.addEventListener('click', () => mutate(verify, () => api('/admin/payments/reconcile', {reference:payment.id}), result =>
        ({paid:'پرداخت و نوبت تأیید شد.',review:'پرداخت تأیید شد و به بخش رسیدگی منتقل شد.',pending:'زرین‌پال هنوز پرداخت را تأیید نکرده است.'})[result.state]));
      row.append(info,verify);
      pendingList.append(row);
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
    const close = event.submitter.value === 'close';
    mutate(event.submitter, () => close ? api('/admin/slots/remove', {starts_at}) :
      api('/admin/slots', {starts_at, length_minutes:Number(length.value)}),
      close ? 'ساعت بسته شد.' : 'مدت قابل رزرو ثبت شد.');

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
