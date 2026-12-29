import { languageCode, textFor, tryErrorText } from '/localization.js?v=3';
import { mountContentAdmin } from '/content-admin.js?v=2';
import { iranDay, mountCalendar } from '/calendar.js?v=2';

const main = document.querySelector('main');
const locale = document.documentElement.lang === 'en' ? 'en' : 'fa';
const route = locale === 'en' ? location.pathname.slice(3) || '/' : location.pathname;
const t = value => textFor(locale,value);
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
const clock = new Intl.DateTimeFormat(languageCode(locale), {timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const day = new Intl.DateTimeFormat(languageCode(locale), {timeZone:'Asia/Tehran',dateStyle:'full'});
const dateTime = timestamp => day.format(timestamp) + (locale === 'en' ? ' at ' : '، ساعت ') + clock.format(timestamp);
const modalityLabels = {online:'آنلاین','in-person':'حضوری',phone:'تلفنی','couples-in-person':'زوج حضوری'};
const faNumber = new Intl.NumberFormat(languageCode(locale));
const mobileNavigation = matchMedia('(max-width: 1160px)');

function wireMobileNavigation() {
  const button = document.querySelector('.mobile-menu-toggle');
  const nav = document.querySelector('#site-navigation');
  if (!button || !nav) return;

  function setOpen(open) {
    button.setAttribute('aria-expanded', String(open));
    nav.hidden = mobileNavigation.matches && !open;
  }

  function syncBreakpoint() {
    button.hidden = !mobileNavigation.matches;
    setOpen(false);
  }

  button.addEventListener('click', () => setOpen(nav.hidden));
  nav.addEventListener('click', event => {
    if (!mobileNavigation.matches || !event.target.closest('a')) return;
    button.focus({preventScroll:true});
    setOpen(false);
  });
  document.addEventListener('click', event => {
    if (mobileNavigation.matches && !nav.contains(event.target) && !button.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobileNavigation.matches || nav.hidden) return;
    setOpen(false);
    button.focus({preventScroll:true});
  });
  mobileNavigation.addEventListener('change', syncBreakpoint);
  syncBreakpoint();
}

function wireServicesMenu() {
  const menu = document.querySelector('#services-nav');
  if (!menu) return;
  const toggle = menu.querySelector('.services-nav-toggle');
  const categories = [...menu.querySelectorAll('.services-nav-category')];
  let current = null;
  const desktopHover = event => !mobileNavigation.matches && event.pointerType === 'mouse';

  function setOpen(button, open) {
    button.setAttribute('aria-expanded', String(open));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
  }

  function select(button) {
    if (current) setOpen(current, false);
    current = button;
    if (current) setOpen(current, true);
  }

  function closeMenu() {
    select(null);
    setOpen(toggle, false);
  }

  toggle.hidden = false;
  toggle.addEventListener('click', event => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    const hovered = desktopHover(event) && menu.matches(':hover');
    if (!open || hovered) setOpen(toggle, true);
    else closeMenu();
  });
  menu.addEventListener('pointerenter', event => {
    if (desktopHover(event)) setOpen(toggle, true);
  });
  menu.addEventListener('pointerleave', event => {
    if (desktopHover(event) && !menu.contains(document.activeElement)) closeMenu();
  });
  for (const button of categories) {
    button.addEventListener('click', event => {
      select(current === button && !desktopHover(event) ? null : button);
    });
    button.parentElement.addEventListener('pointerenter', event => {
      if (desktopHover(event)) select(button);
    });
  }
  menu.addEventListener('focusout', event => {
    const focusArea = mobileNavigation.matches ? menu.closest('nav') : menu;
    if (!focusArea.contains(event.relatedTarget)) closeMenu();
  });
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    event.stopPropagation();
    if (current) {
      const button = current;
      button.focus();
      select(null);
    } else {
      toggle.focus();
      closeMenu();
    }
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) closeMenu();
  });
}

wireServicesMenu();
wireMobileNavigation();

const priceLabel = rial => faNumber.format(rial / 10) + ' ' + t('تومان');
const durationLabel = minutes => faNumber.format(minutes) + ' ' + t('دقیقه');

async function api(path, data) {
  const options = data === undefined ? {} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
  };
  const response = await fetch('/api' + path, options);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(tryErrorText(locale,result.error)), {status:response.status});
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
  document.title = title + ' | ' + t('شراره ولی زاده');
  return page;
}

function wireRegistration() {
  const form = document.querySelector('#event-registration');
  if (!form) return;
  const status = document.querySelector('#event-registration-status');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await api('/events/' + form.dataset.eventId + '/register',Object.fromEntries(new FormData(form)));
      form.reset();
      form.hidden = true;
      notice(status,t('ثبت‌نام شما برای این رویداد انجام شد.'));
    } catch (error) {notice(status,error.message,true);}
    finally {button.disabled = false;}
  });
}

// A tab-local flag, never sent to the server. No user or page identifiers.
function countEvent(event) {
  fetch('/api/metrics',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
    keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({event})}).catch(()=>{});
}
function trackPublicVisit() {
  if (!/^\/(?:$|booking$|services$|(?:articles|events|videos)(?:\/|$))/.test(route) ||
      navigator.doNotTrack==='1' || navigator.globalPrivacyControl) return;
  const now=Date.now();
  let fresh=true;
  try {
    fresh=now-Number(sessionStorage.getItem('lastVisit'))>1800000;
    sessionStorage.setItem('lastVisit',String(now));
  } catch { /* Without storage each page is counted independently. */ }
  const google=/^(www\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(new URL(document.referrer || location.href).hostname);
  if (fresh || google) countEvent(google?'google':'direct');
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(a && a.origin===location.origin && /^\/(en\/)?booking$/.test(a.pathname)) countEvent('click');
  });
  return true;
}
const metricsEnabled=trackPublicVisit();

function drawMetrics(panel,data) {
  const format=n=>n.toLocaleString('fa-IR',{maximumFractionDigits:1});
  const names=['نشست‌ها','ورود از گوگل','کلیک نوبت','باز شدن تقویم','درخواست ثبت‌شده','درخواست در هر ۱۰۰ نشست'];
  const unit=panel.querySelector('select');
  const output=panel.querySelector('.metrics-output');
  unit.onchange=()=>{
    const length=Number(unit.value);
    const count=length===1?7:length===7?4:3;
    const groups=Array.from({length:count},()=>[0,0,0,0,0]);
    const today=Date.parse(data.today);
    for(const {day,event,total} of data.rows){
      const group=groups[Math.floor((today-Date.parse(day))/(86400000*length))];
      if(!group) continue;
      if(event==='google'||event==='direct') group[0]+=total;
      const i=['','google','click','calendar','booking'].indexOf(event);
      if(i>0) group[i]+=total;
    }
    const totals=names.slice(0,5).map((_,i)=>groups.reduce((sum,g)=>sum+g[i],0));
    const cards=element('div','','metric-cards');
    names.forEach((name,i)=>{
      const box=element('div',name);
      box.append(element('strong',i<5?format(totals[i]):totals[0]?format(100*totals[4]/totals[0]):'—'));
      cards.append(box);
    });
    output.replaceChildren(cards);
    const date=days=>new Date(today-days*86400000).toLocaleDateString('fa-IR',{timeZone:'UTC',month:'short',day:'numeric'});
    const peak=Math.max(1,...groups.map(g=>g[0]));
    output.append(element('p','روند نشست‌ها و درخواست‌ها از امروز به عقب'));
    groups.forEach((g,i)=>{
      const row=element('div','','metric-row');
      const bar=document.createElement('meter');
      bar.max=peak;
      bar.value=g[0];
      bar.setAttribute('aria-label','نشست‌ها');
      row.append(element('span',length===1?date(i):date((i+1)*length-1)+' تا '+date(i*length)),bar,
        element('span',format(g[0])+' نشست · '+format(g[4])+' درخواست'));
      output.append(row);
    });
  };
  unit.onchange();
}

async function bookingPage() {
  let calendarCounted=false;
  const directions = main.querySelector('#visit-link');
  const page = createPage(main.querySelector('h1')?.textContent || t('گرفتن نوبت مشاوره'), t('نوع جلسه و یکی از وقت‌های آزاد تقویم را انتخاب کنید.'));
  if (directions) page.append(directions);
  const layout = element('div', '', 'page-grid');
  layout.innerHTML = `
    <div class="panel">
      <form id="booking-form">
        <fieldset id="service-fieldset"><legend>${t('نوع جلسه')}</legend><div class="service-options" id="service-options"></div></fieldset>
        <fieldset id="availability-fieldset"><legend>${t('روز و ساعت')}</legend><p id="calendar-status" class="note" role="status">${t('در حال دریافت وقت‌ها…')}</p><div id="calendar"></div><div class="calendar-times" id="calendar-times" hidden></div></fieldset>
        <section id="selected-appointment" hidden aria-label="${t('خلاصه نوبت')}">
          <div class="notice">
            <strong id="booking-time"></strong>
            <p id="booking-fee"></p>
          </div>
          <fieldset id="contact" hidden><legend>${t('اطلاعات تماس')}</legend>
            <label class="field">${t('نام و نام خانوادگی')}<input name="name" required minlength="2" maxlength="100" autocomplete="name"></label>
            <label class="field">${t('شماره همراه ایرانی')}<input name="phone" type="tel" required maxlength="26" dir="ltr" autocomplete="tel"></label>
            <p class="note">${t('نام و شماره تماس شما برای هماهنگی جلسه در پنل ثبت و با پیامک برای مدیر ارسال می‌شود.')}</p>
            <button class="btn" type="submit">${t('ثبت درخواست نوبت')}</button>
          </fieldset>
        </section>
      </form>
      <div id="booking-status" class="notice" role="status" hidden></div>
    </div>
    <aside class="panel"><h2>${t('پیش از رزرو')}</h2>
      <p>${t('تاریخ‌ها شمسی و ساعت‌ها به وقت ایران هستند. ساعت کاری هر روز از ۸:۰۰ تا ۲۴:۰۰ است. آخرین نوبت ساعت ۲۳:۰۰ شروع می‌شود. هر نوبت یک ساعت کامل از تقویم مشترک را می‌گیرد.')}</p>
      <p>${t('پس از ثبت درخواست، زمان انتخابی برای شما رزرو می‌شود. برای تأیید نهایی با شما تماس می‌گیریم.')}</p>
    </aside>`;
  page.append(layout);
  const form = layout.querySelector('form');
  const calendar = layout.querySelector('#calendar');
  const calendarStatus = layout.querySelector('#calendar-status');
  const availabilityFieldset = layout.querySelector('#availability-fieldset');
  const summary = layout.querySelector('#selected-appointment');
  const selectedTime = layout.querySelector('#booking-time');
  const button = form.querySelector('button[type=submit]');
  const contact = layout.querySelector('#contact');
  const status = layout.querySelector('#booking-status');
  const amount = layout.querySelector('#booking-fee');
  const serviceFieldset = layout.querySelector('#service-fieldset');
  const config = await api('/booking-options').catch(() => null);
  if (!config?.services) {
    notice(calendarStatus, t('دریافت تعرفه‌ها و وقت‌های آزاد ممکن نشد. صفحه را دوباره بارگذاری کنید.'), true);
    return;
  }
  contact.hidden = false;
  const options = layout.querySelector('#service-options');
  const requested = location.hash.slice(1);
  const initialService = Object.hasOwn(config.services, requested) ? requested : 'in-person';
  for (const [key, service] of Object.entries(config.services)) {
    const label = element('label', '', 'choice service-option');
    const control = document.createElement('input');
    control.type = 'radio';
    control.name = 'modality';
    control.value = key;
    control.checked = key === initialService;
    const details = element('span', '', 'service-description');
    details.append(element('strong', t(service.label)),
      element('span', durationLabel(service.minutes) + ' · ' + priceLabel(service.amount)));
    label.append(control, details);
    options.append(label);
  }
  function showSelection(start) {
    const service = config.services[form.elements.modality.value];
    selectedTime.textContent = dateTime(start);
    amount.textContent = t(service.label) + ' · ' + durationLabel(service.minutes) + ' · ' + priceLabel(service.amount);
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
    notice(calendarStatus, t('در حال دریافت وقت‌ها…'));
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
        const back = element('button', t('تغییر روز'), 'btn secondary small');
        back.type = 'button';
        back.addEventListener('click', () => {
          previousDate = null;
          times.hidden = true;
          times.replaceChildren();
          summary.hidden = true;
          calendar.hidden = false;
          notice(calendarStatus, t('یکی از روزهای دارای وقت آزاد را انتخاب کنید.'));
          calendar.querySelector('[aria-pressed="true"]')?.focus();
        });
        const bar = element('div', '', 'calendar-header');
        bar.append(heading, back);
        times.replaceChildren(bar, element('p', t('ساعت آزاد را انتخاب کنید.'), 'note'));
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
      calendarView = mountCalendar(calendar, {locale,available, selected, initialMonth:calendarView?.month ?? visibleMonth ?? slots[0]?.starts_at, onSelect:selectDate});
      if(metricsEnabled && !calendarCounted) {
        calendarCounted=true;
        countEvent('calendar');
      }
      notice(calendarStatus, slots.length ? t('یکی از روزهای دارای وقت آزاد را انتخاب کنید.') :
        t('برای این نوع جلسه هنوز وقت آزادی در تقویم نیست.'));
      if (selected !== null) selectDate(selected, false);
    } catch (error) {
      if (requestId === refreshId) notice(calendarStatus, error.message, true);
    }
  }

  serviceFieldset.addEventListener('change', () => {
    notice(status, '');
    refresh();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    button.disabled = true;
    serviceFieldset.disabled = true;
    availabilityFieldset.disabled = true;
    notice(status, t('در حال ثبت درخواست…'));
    try {
      const result = await api('/bookings', {...data, starts_at:Number(data.slot)});
      form.hidden = true;
      notice(status, t('زمان انتخابی برای شما رزرو شد. برای تأیید نهایی با شما تماس می‌گیریم.'));
      status.append(element('p', dateTime(Number(data.slot))), element('strong', t('کد پیگیری') + ' '),
        element('bdi', result.reference));
      status.tabIndex = -1;
      status.focus();
    } catch (error) {
      if (error.status === 409) await refresh();
      notice(status, error.message, true);
    } finally {
      button.disabled = false;
      serviceFieldset.disabled = false;
      availabilityFieldset.disabled = false;
    }
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted || form.hidden) return;
    button.disabled = false;
    serviceFieldset.disabled = false;
    availabilityFieldset.disabled = false;
    notice(status, '');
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
  let calendarExpiryTimer;
  const logout = element('button', 'قفل کردن پنل', 'btn secondary small');
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    try {
      await api('/admin/session/logout', {});
      clearTimeout(calendarExpiryTimer);
      await managePage();
    } catch (error) { notice(status, error.message, true); logout.disabled = false; }
  });
  page.append(logout);
  const metrics=element('details','','panel metrics');
  metrics.innerHTML=`<summary>آمار بازدید و درخواست نوبت</summary>
    <label class="field">بازه تا امروز به وقت تهران<select>
    <option value="1">روزانه · ۷ روز</option><option value="7">هفتگی · ۴ هفته</option><option value="30">ماهانه · ۳ دوره ۳۰ روزه</option></select></label>
    <div class="metrics-output"></div>
    <p class="note">نشست تخمینی است. هر تب پس از ۳۰ دقیقه فاصله بین صفحات یا ورود از گوگل، نشست تازه حساب می‌شود. بدون حافظه مرورگر هر صفحه یک نشست است. ورود گوگل فقط با ارجاع قابل تشخیص ثبت می‌شود. کلیک‌ها ممکن است تکراری باشند. درخواست‌ها شامل ثبت موفق سایت حتی در صورت لغو بعدی هستند. نسبت درخواست به نشست تقریبی است و حضور در جلسه را نشان نمی‌دهد. آمار از زمان نصب ثبت می‌شود.</p>`;
  page.append(metrics);
  const layout = element('div', '', 'manage-grid');
  layout.innerHTML = `
    <section class="panel"><h2>تقویم مشترک</h2>
      <div id="booking-readiness" class="notice" role="status"></div>
      <form id="slot-form">
        <fieldset><legend>تاریخ شمسی جلسه</legend><div id="admin-calendar"></div></fieldset>
        <label class="field">ساعت شروع به وقت ایران
          <select name="time" required>
            <option value="">انتخاب ساعت</option>
            ${Array.from({length:16}, (_, index) => {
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
      <details class="manual-reservation">
        <summary>ثبت نوبت تلفنی یا خارج از سایت</summary>
        <form id="manual-form" autocomplete="off">
          <p id="manual-date" class="notice">روز و ساعت را از تقویم بالا انتخاب کنید.</p>
          <label class="field">نام و نام خانوادگی<input name="name" required minlength="2" maxlength="100"></label>
          <label class="field">شماره همراه<input name="phone" type="tel" dir="ltr" required maxlength="26"></label>
          <label class="field">نوع جلسه<select name="modality">
            ${Object.entries(modalityLabels).map(([key,title])=>'<option value="'+key+'">'+title+'</option>').join('')}
          </select></label>
          <label class="field">توضیحات هماهنگی (اختیاری، فقط مدیر)
            <textarea name="coordination" maxlength="300" rows="2" placeholder="از درج اطلاعات درمانی خودداری کنید"></textarea>
          </label>
          <p>با ثبت نوبت، ساعت بسته و پیامک‌های معمول رزرو ارسال می‌شوند.</p>
          <button class="btn">ثبت نوبت مراجع</button>
          <p role="status" hidden></p>
        </form>
      </details>
      <ul class="list" id="slot-list"></ul>
      <h3>ساعت‌های بسته</h3>
      <ul class="list" id="closed-slots"></ul>
    </section>
    <section class="panel" id="survey-admin"></section>
    <section class="panel" id="admin-therapy-room"><h2>اتاق درمان</h2>
      <p>برای شروع جلسه بدون نوبت، گوگل میت را با حساب خود باز کنید و لینک جلسه را برای مراجع بفرستید.</p>
      <div class="choices"><a class="btn small" href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer">شروع جلسه فوری در گوگل میت</a></div>
      <h3>جلسه‌های نوبت‌دار</h3>
      <p>برای نوبت آنلاین قطعی، لینک جلسه را ثبت کنید و لینک دعوت سایت را برای مراجع بفرستید.</p>
      <ul class="list" id="therapy-bookings"></ul>
    </section>
    <section class="panel"><h2>نوشتن مطلب</h2>
      <form id="article-form">
        <label class="field">عنوان<input name="title" required maxlength="120"></label>
        <label class="field">دسته‌بندی<input name="category" required maxlength="40"></label>
        <label class="field">پیوند به خدمت
          <select name="service_id"><option value="">بدون پیوند به خدمات</option></select>
        </label>
        <label class="field">خلاصه<textarea name="summary" required maxlength="350" rows="2"></textarea></label>
        <label class="field">متن مطلب<textarea name="body" required maxlength="14000" rows="7"></textarea></label>
        <details class="translation-fields"><summary>نسخه انگلیسی مقاله (اختیاری)</summary>
          <label class="field">عنوان انگلیسی<input name="title_en" maxlength="120" dir="ltr"></label>
          <label class="field">دسته انگلیسی<input name="category_en" maxlength="40" dir="ltr"></label>
          <label class="field">خلاصه انگلیسی<textarea name="summary_en" maxlength="350" rows="2" dir="ltr"></textarea></label>
          <label class="field">متن انگلیسی<textarea name="body_en" maxlength="14000" rows="7" dir="ltr"></textarea></label>
        </details>
        <div class="choices">
          <button class="btn small" type="submit" value="publish">انتشار مطلب</button>
          <button class="btn small secondary" type="submit" value="draft">ذخیره پیش‌نویس</button>
          <button class="btn small secondary" id="new-article" type="button" hidden>مطلب جدید</button>
        </div>
      </form>
      <ul class="list" id="article-list"></ul>
    </section>
    `;
  page.append(layout);
  const slotForm = layout.querySelector('#slot-form');
  const slotList = layout.querySelector('#slot-list');
  const therapyBookings = layout.querySelector('#therapy-bookings');
  const closedSlots = layout.querySelector('#closed-slots');
  const articleForm = layout.querySelector('#article-form');
  const articleList = layout.querySelector('#article-list');
  const serviceGroups = new Map();
  const serviceNames = new Map();
  for (const {id, name, group} of state.services ?? []) {
    if (!serviceGroups.has(group)) {
      const options = document.createElement('optgroup');
      options.label = group;
      articleForm.elements.service_id.append(options);
      serviceGroups.set(group, options);
    }
    const option = element('option', name);
    option.value = id;
    serviceGroups.get(group).append(option);
    serviceNames.set(id, name);
  }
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

  const manualForm=layout.querySelector('#manual-form');
  manualForm.elements.modality.value='in-person';
  manualForm.onsubmit=async event=>{
    event.preventDefault();
    const starts_at=selectedStart();
    const feedback=manualForm.querySelector('[role=status]');
    if(!Number.isFinite(starts_at) || starts_at<=Date.now()) return notice(feedback,'روز و ساعت آینده را از تقویم بالا انتخاب کنید.',true);
    const data=Object.fromEntries(new FormData(manualForm));
    if(!confirm('ثبت نوبت '+data.name+' برای '+dateTime(starts_at)+' و ارسال پیامک به '+data.phone+'؟')) return;
    await mutate(event.submitter,async()=>{
      try {
        await api('/admin/bookings',{...data,starts_at});
      } catch(error) { notice(feedback,error.message,true); throw error; }
      manualForm.reset();
      manualForm.elements.modality.value='in-person';
      notice(feedback,'نوبت ثبت شد. '+dateTime(starts_at));
    },'نوبت مراجع ثبت شد.');
  };
  function datePreview() {
    const start = selectedStart();
    layout.querySelector('#manual-date').textContent=Number.isFinite(start)? dateTime(start):'روز و ساعت را از تقویم بالا انتخاب کنید.';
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

  function roomControls(slot) {
    const panel = element('details', '', 'therapy-admin');
    panel.append(element('summary', slot.meet_code ? 'مدیریت جلسه' : 'آماده‌سازی جلسه'));
    const create = link('ساخت جلسه در گوگل میت', 'https://meet.google.com/new', 'btn secondary small');
    create.target = '_blank';
    create.rel = 'noopener noreferrer';
    const form = element('form');
    const label = element('label', 'لینک جلسه گوگل میت', 'field');
    const meetUrl = document.createElement('input');
    meetUrl.type = 'url';
    meetUrl.dir = 'ltr';
    meetUrl.required = true;
    meetUrl.value = slot.meet_code ? 'https://meet.google.com/' + slot.meet_code : '';
    label.append(meetUrl);
    const save = element('button', 'ثبت جلسه برای این نوبت', 'btn small');
    form.append(label, save);
    form.addEventListener('submit', event => {
      event.preventDefault();
      mutate(save, () => api('/admin/therapy-room', {reference:slot.reference, meetUrl:meetUrl.value}), 'اتاق درمان ثبت شد. لینک دعوت در همین نوبت آماده است.');
    });
    panel.append(create, form);
    if (slot.guest_token) {
      panel.open = true;
      const invitationLabel = element('label', 'لینک دعوت خصوصی برای مراجع', 'field');
      const invitation = document.createElement('input');
      invitation.readOnly = true;
      invitation.dir = 'ltr';
      invitation.value = location.origin + '/therapy-room#' + slot.guest_token;
      invitation.addEventListener('focus', () => invitation.select());
      invitationLabel.append(invitation);
      const copy = element('button', 'کپی لینک دعوت', 'btn secondary small');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(invitation.value);
          copy.textContent = 'لینک کپی شد';
        } catch { invitation.focus(); }
      });
      const join = link('ورود مدیر به جلسه', meetUrl.value, 'btn secondary small');
      join.target = '_blank';
      join.rel = 'noopener noreferrer';
      const controls = element('div', '', 'choices');
      controls.append(copy, join);
      panel.append(invitationLabel, controls);
    }
    return panel;
  }

  function removeExpiredCalendarRows() {
    clearTimeout(calendarExpiryTimer);
    const now = Date.now();
    let nextExpiry = Infinity;
    for (const row of [...slotList.children]) {
      if (row.dataset.expiresAt === undefined) continue;
      const expiresAt = Number(row.dataset.expiresAt);
      if (expiresAt <= now) row.remove();
      else nextExpiry = Math.min(nextExpiry, expiresAt);
    }
    if (!slotList.children.length) {
      slotList.append(element('li', 'نوبت فعال یا ساعت آینده با تنظیم اختصاصی وجود ندارد.'));
    }
    if (Number.isFinite(nextExpiry)) {
      calendarExpiryTimer = setTimeout(removeExpiredCalendarRows, Math.min(nextExpiry - now, 2_147_483_647));
    }
  }

  function render() {
    if(state.metrics) drawMetrics(metrics,state.metrics);
    showSurveyAdmin(layout.querySelector('#survey-admin'),state.survey,mutate);
    const readiness = layout.querySelector('#booking-readiness');
    readiness.textContent = ['رزرو مستقیم فعال است.', ...state.warnings].join(' ');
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
    const now = Date.now();
    const onlineBookings = state.slots.filter(slot => slot.reference && slot.modality === 'online' &&
      slot.starts_at + slot.duration_minutes * 60_000 > now);
    therapyBookings.replaceChildren();
    if (!onlineBookings.length) {
      therapyBookings.append(element('li', 'فعلاً نوبت آنلاین قطعی برای برگزاری جلسه وجود ندارد.'));
    }
    for (const slot of onlineBookings) {
      const row = element('li');
      const info = element('div');
      info.append(element('strong', slot.name), element('p', dateTime(slot.starts_at), 'note'));
      if (slot.is_test) info.append(element('p', 'رزرو آزمایشی', 'note'));
      info.append(roomControls(slot));
      row.append(info);
      therapyBookings.append(row);
    }
    slotList.replaceChildren();
    for (const slot of state.slots) {
      if (closedStarts.has(slot.starts_at)) continue;
      const row = element('li');
      row.dataset.expiresAt = String(slot.starts_at + (slot.duration_minutes ?? 0) * 60_000);
      const info = element('div');
      info.append(element('strong', dateTime(slot.starts_at)));
      if (slot.reference) {
        const label = slot.is_test ? 'رزرو آزمایشی' : slot.manual ? 'ثبت مدیر' : 'رزرو سایت';
        info.append(element('p', slot.name + ' · ' + modalityLabels[slot.modality] + ' · ' + durationLabel(slot.duration_minutes) + ' · ' + label));
        info.append(element('bdi', slot.phone), element('p', slot.reference, 'note'));
        if(slot.coordination) info.append(element('p',slot.coordination,'note'));
        if (!slot.is_test) {
          const statuses = {queued:'در صف',sending:'در حال ارسال',submitted:'تحویل به سرویس',failed:'خطای ارسال',uncertain:'نیازمند بررسی'};
          const entries = state.sms.filter(item => item.booking_ref === slot.reference);
          for (const {recipient,state:delivery} of entries) {
            const labels = {customer:'مراجع', manager:'مدیر', counselor:'مشاور'};
            info.append(element('p', 'پیامک ' + labels[recipient] + ' · ' + statuses[delivery], 'note'));
          }
          if (entries.some(item => item.state === 'failed' || item.state === 'queued')) {
            const retry = element('button','بررسی و تلاش دوباره پیامک','btn secondary small');
            retry.addEventListener('click', () => mutate(retry, () => api('/admin/sms/retry', {reference:slot.reference}), 'وضعیت ارسال پیامک به‌روز شد.'));
            info.append(retry);
          }
        }
      } else info.append(element('p', 'زمان شروع · حداکثر ' + durationLabel(slot.length_minutes)));
      row.append(info);
      {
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
    removeExpiredCalendarRows();
    articleList.replaceChildren();
    if (!state.articles.length) articleList.append(element('li','هنوز مطلبی از پنل وارد نشده است.'));
    for (const article of state.articles) {
      const row = element('li');
      const edit = element('button', 'ویرایش', 'btn secondary small');
      edit.addEventListener('click', () => {
        editingId = article.id;
        for (const field of ['title','category','summary','body','title_en','category_en','summary_en','body_en','service_id']) articleForm.elements[field].value = article[field] ?? '';
        newArticle.hidden = false;
        articleForm.elements.title.focus();
      });
      const actions = element('div','','choices');
      actions.append(edit);
      if (article.published) {
        const view = link('مشاهده مقاله','/articles/' + encodeURIComponent(article.id));
        view.target = '_blank';
        view.rel = 'noopener';
        actions.append(view);
      }
      const info = element('div');
      info.append(element('span', article.title + (article.published ? ' · منتشرشده' : ' · پیش‌نویس')));
      if (serviceNames.has(article.service_id)) {
        info.append(element('p', serviceNames.get(article.service_id), 'note'));
      }
      row.append(info, actions);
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
  const content = element('div','','manage-grid content-admin');
  page.append(content);
  await mountContentAdmin(content,{api,element,link,notice,dateTime,faNumber});
}

function wireTherapyRoom() {
  const token = location.hash.slice(1);
  if (!/^[a-f0-9]{64}$/.test(token)) return;
  const button = document.querySelector('#room-check');
  const status = document.querySelector('#room-status');
  const english = locale === 'en';
  let join;
  async function check() {
    button.disabled = true;
    join?.remove();
    try {
      const response = await fetch('/api/therapy-room', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({token})
      });
      const session = await response.json();
      if (session.state === 'ready') {
        join = link(english ? 'Join in Google Meet' : 'ورود به جلسه در گوگل میت', session.url, 'btn');
        join.target = '_blank';
        join.rel = 'noopener noreferrer';
        button.after(join);
        status.textContent = '';
      } else if (session.state === 'waiting') {
        status.textContent = (english ? 'Your session starts ' : 'زمان شروع جلسه: ') + dateTime(session.starts_at);
      } else if (session.state === 'ended') {
        status.textContent = english ? 'This session has ended.' : 'زمان این جلسه به پایان رسیده است.';
      } else if (session.state === 'unavailable') {
        status.textContent = english ? 'This invitation is unavailable.' : 'این لینک دعوت در دسترس نیست.';
      } else throw new Error('Room status unavailable');
    } catch {
      status.textContent = english ? 'Could not check access. Please try again.' : 'بررسی دسترسی ممکن نشد. دوباره تلاش کنید.';
    } finally {
      button.disabled = false;
    }
  }
  button.hidden = false;
  button.addEventListener('click', check);
  check();
}

function wireInvitation() {
  const box=element('details','','wrap invitation');
  box.lang='fa';
  box.dir='rtl';
  box.innerHTML=`<summary>کد دعوت</summary>
    <form autocomplete="off">
      <label class="field">کد شخصی پیامک را وارد کنید
        <input required dir="ltr" spellcheck="false" autocapitalize="off" maxlength="64" autocomplete="off">
      </label>
      <button class="btn small">ادامه</button>
      <p role="status" hidden></p>
    </form>`;
  main.append(box);
  const form=box.querySelector('form');
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('button');
    const message=form.querySelector('p');
    const token=form.querySelector('input').value.toLowerCase().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/[\s-]/g,'');
    button.disabled=true;
    try {
      await api('/survey/check',{token});
      form.reset();
      box.remove();
      const page=element('section','','wrap survey');
      page.dir='rtl';
      page.lang='fa';
      page.append(element('h2','نظرسنجی خصوصی'),message);
      main.append(page);
      showSurvey(page,message,token);
      page.tabIndex=-1;
      page.focus({preventScroll:true});
      page.scrollIntoView({block:'start'});
    } catch(error) { notice(message,error.message,true); }
    finally {button.disabled=false;}
  };
}

async function surveyPage() {
  const token=location.hash.slice(1);
  history.replaceState(null,'',location.pathname);
  const page=createPage('نظرسنجی خصوصی');
  page.classList.add('survey');
  const message=element('p','در حال بررسی دعوت‌نامه…','notice');
  message.setAttribute('role','status');
  page.append(message);
  try {
    if(!/^[a-f0-9]{32}$/.test(token)) throw new Error('کد پیامک را در بخش «کد دعوت» پایین صفحه اصلی وارد کنید.');
    await api('/survey/check',{token});
  } catch(error) { notice(message,error.message,true); return; }
  showSurvey(page,message,token);
}

function showSurvey(page,message,token) {
  const form=element('form','','panel');
  form.innerHTML=`
    <p>از اعتمادتان ممنونیم. شرکت در این نظرسنجی اختیاری است. لطفاً نام، شماره تماس یا جزئیات شخصی جلسه را ننویسید.</p>
    <fieldset><legend>از تجربه این جلسه چقدر رضایت داشتید؟</legend>
      <div class="rating">${[1,2,3,4,5].map(n=>'<label><input type="radio" name="rating" required value="'+n+'"><span>'+faNumber.format(n)+'</span></label>').join('')}</div>
      <div class="scale"><span>خیلی کم</span><span>خیلی زیاد</span></div>
    </fieldset>
    <label class="field">چه چیزی مفید بود یا می‌توانست بهتر باشد؟
      <textarea name="comment" rows="5" required maxlength="1200"></textarea></label>
    <p class="note">نظر شما برای مدیر ارسال و به نوبت شما متصل می‌شود. در حالت عادی فقط مدیر آن را می‌بیند.</p>
    <label class="field"><input type="checkbox" name="consent"> اجازه می‌دهم متن و امتیازم بعد از بررسی، بدون نمایش نام و شماره، در سایت عمومی منتشر شود.</label>
    <button class="btn">ثبت نظر</button>`;
  message.hidden=true;
  page.insertBefore(form,message);
  form.onsubmit=async e=>{
    e.preventDefault();
    const data=new FormData(form);
    const button=form.querySelector('button');
    button.disabled=true;
    try {
      await api('/survey',{token,rating:Number(data.get('rating')),comment:data.get('comment'),consent:data.has('consent')});
      form.remove();
      notice(message,'سپاس از وقتی که گذاشتید. نظر شما ثبت شد.');
    } catch(error) { notice(message,error.message,true); button.disabled=false; }
  };
}

function showSurveyAdmin(panel,data,mutate) {
  const heading=element('h2','حضور، نظرسنجی و پیگیری');
  panel.replaceChildren(heading,element('p','جلسه‌های پایان‌یافته تا ۲۴ ساعت پس از شروع در این بخش می‌مانند. فقط برای مراجع حاضر و موافق دریافت پیامک، حضور را تأیید کنید. دعوت دو ساعت پس از شروع یا بعد از تأیید دیرهنگام ارسال می‌شود.'));
  if(!data.ready) panel.append(element('p','برای ارسال، الگوی MELI_SURVEY_BODY_ID و کلید ملی‌پیامک را بررسی کنید.','notice'));
  if(!data.weeklyReady) panel.append(element('p','برای یادآوری یک هفته بعد، الگوی MELI_FOLLOWUP_BODY_ID را تنظیم کنید.','notice'));
  panel.append(element('p','برای یادآوری هفته بعد، جداگانه حضور و رضایت مراجع را تأیید کنید. اگر نوبت جدیدتری دارد، پیام ارسال نمی‌شود.'));
  const refresh=element('button','به‌روزرسانی فهرست','btn small secondary');
  refresh.onclick=()=>mutate(refresh,async()=>{},'فهرست به‌روز شد.');
  panel.append(refresh);
  const labels={queued:'در صف',skipped:'بدون دعوت',sending:'در حال ارسال',submitted:'تحویل به سرویس',answered:'نظر ثبت شد',failed:'خطای ارسال',uncertain:'نیازمند بررسی در ملی‌پیامک'};
  function action(row,title,path,payload,question) {
    const button=element('button',title,'btn small secondary');
    button.onclick=()=>{
      if(question && !confirm(question)) return;
      mutate(button,()=>api(path,payload),'وضعیت به‌روز شد.');
    };
    row.append(button);
  }
  if(!data.sessions.length) panel.append(element('p','جلسه‌ای برای بررسی حضور وجود ندارد.'));
  for(const s of data.sessions) {
    const row=element('div','','review-row');
    row.append(element('strong',s.name+' · '+dateTime(s.slot_start)),element('p',labels[s.state]||'در انتظار تأیید حضور'));
    if(!s.state || ['skipped','failed','queued'].includes(s.state)){
      if(s.state!=='queued' && data.ready) action(row,'تأیید حضور و دعوت','/admin/attendance',{reference:s.reference,state:'queued'},'جلسه برگزار شده و شماره مراجع برای ارسال دعوت صحیح است؟');
      if(s.state!=='skipped') action(row,'عدم ارسال نظرسنجی','/admin/attendance',{reference:s.reference,state:'skipped'});
    }
    if(data.weeklyReady && (!s.weekly || s.weekly==='cancelled')) {
      action(row,'تأیید حضور و یادآوری هفته بعد','/admin/weekly',{reference:s.reference,attendedWithConsent:true},
        'جلسه برگزار شده و مراجع با دریافت پیامک یادآوری در '+dateTime(s.slot_start+7*86400000)+' موافق است؟');
    }
    panel.append(row);
  }
  panel.append(element('h3','پیگیری یک هفته بعد'));
  if(!data.weekly.length) panel.append(element('p','یادآوری فعالی ندارید.'));
  for(const w of data.weekly){
    const row=element('div','','review-row');
    const status={...labels,cancelled:'لغو شده',superseded:'دارای نوبت جدیدتر'}[w.state];
    row.append(element('strong',w.name+' · '+dateTime(w.due)),element('p',status));
    if(w.state==='queued') action(row,'لغو یادآوری','/admin/weekly',{reference:w.booking,cancel:true},'یادآوری هفته بعد لغو شود؟');
    panel.append(row);
  }
  panel.append(element('h3','نظرهای دریافتی'),element('p','پیش از انتشار مطمئن شوید متن فاقد مشخصات فردی و اطلاعات حساس است.'));
  if(!data.reviews.length) panel.append(element('p','هنوز نظری ثبت نشده است.'));
  for(const r of data.reviews){
    const row=element('div','','review-row');
    const status=!r.consent?'خصوصی':r.visibility==='public'?'منتشر شده':r.visibility==='hidden'?'پنهان':'در انتظار بررسی';
    row.append(element('strong',faNumber.format(r.rating)+' از ۵ · '+status),element('p',r.comment));
    if(r.consent && r.visibility!=='public') action(row,'انتشار بدون نام','/admin/reviews',{id:r.id,visibility:'public'},'متن فاقد اطلاعات شناسایی و مناسب انتشار عمومی است؟');
    if(r.consent && r.visibility!=='hidden') action(row,'عدم نمایش','/admin/reviews',{id:r.id,visibility:'hidden'});
    panel.append(row);
  }
}

if(route==='/') wireInvitation();
else if(route==='/survey') surveyPage();
else if (route === '/booking') bookingPage();
else if (route === '/manage') managePage();
else if (route === '/therapy-room') wireTherapyRoom();
else if (/^\/events\//.test(route)) wireRegistration();
