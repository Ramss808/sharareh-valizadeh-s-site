export async function mountContentAdmin(container, {api, element, link, notice, dateTime, faNumber}) {
  container.innerHTML = `
    <section class="panel"><h2>انتشار ویدیو</h2>
      <form id="video-form">
        <label class="field">عنوان<input name="title" maxlength="120" required></label>
        <label class="field">توضیح ویدیو<textarea name="description" rows="3" maxlength="6000" required></textarea></label>
        <details class="translation-fields"><summary>نسخه انگلیسی ویدیو (اختیاری)</summary>
          <label class="field">عنوان انگلیسی<input name="title_en" maxlength="120" dir="ltr"></label>
          <label class="field">توضیح انگلیسی<textarea name="description_en" rows="3" maxlength="6000" dir="ltr"></textarea></label>
        </details>
        <label class="field">لینک ویدیو از آپارات یا یوتیوب<input name="url" type="url" dir="ltr"></label>
        <label class="field" id="video-file-field">یا فایل MP4 / WebM تا ۲۵ مگابایت
          <input name="video" type="file" accept=".mp4,.webm,video/mp4,video/webm"></label>
        <div class="choices">
          <button class="btn small" type="submit" value="true">انتشار ویدیو</button>
          <button class="btn small secondary" type="submit" value="false">ذخیره پیش‌نویس</button>
          <button class="btn small secondary" type="button" id="video-new" hidden>ویدیوی جدید</button>
        </div>
      </form>
      <p class="notice" role="status" id="video-status" hidden></p>
      <ul class="list" id="videos-admin-list"></ul>
    </section>
    <section class="panel"><h2>رویدادها و ثبت‌نام</h2>
      <form id="event-form">
        <label class="field">عنوان رویداد<input name="title" maxlength="120" required></label>
        <label class="field">توضیح رویداد<textarea name="description" rows="3" maxlength="6000" required></textarea></label>
        <label class="field">تاریخ میلادی و ساعت شروع به وقت ایران<input name="starts" type="datetime-local" required dir="ltr"></label>
        <p id="event-date-preview" class="note" aria-live="polite"></p>
        <label class="field">شیوه برگزاری<select name="format"><option value="in-person">حضوری</option><option value="online">آنلاین</option></select></label>
        <label class="field">نشانی محل یا نام بستر آنلاین<input name="venue" maxlength="200" required></label>
        <details class="translation-fields"><summary>نسخه انگلیسی رویداد (اختیاری)</summary>
          <label class="field">عنوان انگلیسی<input name="title_en" maxlength="120" dir="ltr"></label>
          <label class="field">توضیح انگلیسی<textarea name="description_en" rows="3" maxlength="6000" dir="ltr"></textarea></label>
          <label class="field">نشانی یا بستر به انگلیسی<input name="venue_en" maxlength="200" dir="ltr"></label>
        </details>
        <div class="choices">
          <label class="choice"><input name="free" type="checkbox" checked> رایگان</label>
          <label class="choice"><input name="registration_open" type="checkbox" checked> ثبت‌نام باز</label>
        </div>
        <div class="choices content-actions">
          <button class="btn small" type="submit" value="true">انتشار روی برد</button>
          <button class="btn small secondary" type="submit" value="false">ذخیره پیش‌نویس</button>
          <button class="btn small secondary" type="button" id="event-new" hidden>رویداد جدید</button>
        </div>
      </form>
      <p class="notice" role="status" id="event-status" hidden></p>
      <ul class="list" id="events-admin-list"></ul>
      <section id="event-roster" hidden aria-label="فهرست ثبت‌نام‌کنندگان"></section>
    </section>`;
  const videoForm = container.querySelector('#video-form');
  const eventForm = container.querySelector('#event-form');
  const videoStatus = container.querySelector('#video-status');
  const eventStatus = container.querySelector('#event-status');
  const roster = container.querySelector('#event-roster');
  const videoNew = container.querySelector('#video-new');
  const eventNew = container.querySelector('#event-new');
  const videoList = container.querySelector('#videos-admin-list');
  const eventList = container.querySelector('#events-admin-list');
  let videoId = '';
  let eventId = '';
  let rosterRequest = 0;
  let latestLoad = 0;

  const start = () => Date.parse(eventForm.elements.starts.value + '+03:30');
  function eventDate() {
    const value = start();
    container.querySelector('#event-date-preview').textContent = Number.isFinite(value) ? dateTime(value) : '';
  }
  eventForm.elements.starts.addEventListener('input',eventDate);

  function resetVideo() {
    videoId = ''; videoForm.reset(); videoNew.hidden = true;
  }
  function resetEvent() {
    eventId = ''; eventForm.reset(); eventNew.hidden = true; eventDate();
  }
  videoNew.addEventListener('click',resetVideo);
  eventNew.addEventListener('click',resetEvent);

  function viewLink(text, href) {
    const anchor = link(text,href);
    anchor.target = '_blank';
    anchor.rel = 'noopener';
    return anchor;
  }

  async function showRoster(event, offset = 0) {
    const requestId = ++rosterRequest;
    roster.hidden = false;
    roster.replaceChildren(element('h3',event.title), element('p','در حال دریافت ثبت‌نام‌ها…'));
    try {
      const registrations = await api('/admin/events/' + event.id + '/registrations?offset=' + offset);
      if (requestId !== rosterRequest) return;
      roster.replaceChildren(element('h3',event.title),
        element('p',faNumber.format(event.registration_count) + ' ثبت‌نام'));
      if (!registrations.length) roster.append(element('p','برای این صفحه ثبت‌نامی ثبت نشده است.'));
      const list = element('ul','','list');
      for (const person of registrations) {
        const row = element('li');
        row.append(element('strong',person.first_name + ' ' + person.last_name), element('bdi',person.phone), element('bdi',person.email));
        list.append(row);
      }
      roster.append(list);
      const controls = element('div','','choices');
      for (const [label, next] of [['صفحه قبل',offset-100],['صفحه بعد',offset+100]]) {
        if (next < 0 || next >= event.registration_count) continue;
        const button = element('button',label,'btn secondary small');
        button.type = 'button';
        button.addEventListener('click',() => showRoster(event,next));
        controls.append(button);
      }
      roster.append(controls);
    } catch (error) {
      if (requestId === rosterRequest) roster.replaceChildren(element('p',error.message,'notice error'));
    }
  }

  async function load() {
    const sequence = ++latestLoad;
    const state = await api('/admin/content');
    if (sequence !== latestLoad) return;
    container.querySelector('#video-file-field').hidden = !state.uploadEnabled;
    videoForm.elements.video.disabled = !state.uploadEnabled;
    videoList.replaceChildren();
    if (!state.videos.length) videoList.append(element('li','هنوز ویدیویی ثبت نشده است.'));
    for (const video of state.videos) {
      const row = element('li');
      const edit = element('button','ویرایش','btn secondary small');
      edit.addEventListener('click',() => {
        resetVideo();
        videoId = video.id;
        videoForm.elements.title.value = video.title;
        videoForm.elements.description.value = video.description;
        videoForm.elements.title_en.value = video.title_en ?? '';
        videoForm.elements.description_en.value = video.description_en ?? '';
        videoNew.hidden = false;
        videoForm.elements.title.focus();
      });
      const actions = element('div','','choices');
      actions.append(edit);
      if (video.published) actions.append(viewLink('مشاهده ویدیو','/videos/' + video.id));
      row.append(element('span',video.title + (video.published ? '' : ' · پیش‌نویس')),actions);
      videoList.append(row);
    }
    eventList.replaceChildren();
    if (!state.events.length) eventList.append(element('li','هنوز رویدادی ثبت نشده است.'));
    for (const event of state.events) {
      const row = element('li');
      const label = element('div');
      label.append(element('strong',event.title + (event.published ? '' : ' · پیش‌نویس')),
        element('p',dateTime(event.starts_at) + ' · ' + faNumber.format(event.registration_count) + ' ثبت‌نام'));
      const edit = element('button','ویرایش','btn secondary small');
      edit.addEventListener('click',() => {
        eventId = event.id;
        for (const field of ['title','description','format','venue','title_en','description_en','venue_en']) eventForm.elements[field].value = event[field] ?? '';
        eventForm.elements.starts.value = new Date(event.starts_at + 210 * 60_000).toISOString().slice(0,16);
        eventForm.elements.free.checked = Boolean(event.free);
        eventForm.elements.registration_open.checked = Boolean(event.registration_open);
        eventNew.hidden = false;
        eventDate();
        eventForm.elements.title.focus();
      });
      const list = element('button','فهرست ثبت‌نام','btn secondary small');
      list.addEventListener('click',() => showRoster(event));
      const actions = element('div','','choices');
      actions.append(edit,list);
      if (event.published) actions.append(viewLink('مشاهده رویداد','/events/' + event.id));
      row.append(label,actions);
      eventList.append(row);
    }
  }

  videoForm.addEventListener('submit',async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    notice(videoStatus,'در حال ذخیره ویدیو…');
    try {
      const data = new FormData(videoForm);
      data.set('id',videoId);
      data.set('published',button.value);
      const response = await fetch('/api/admin/videos',{method:'POST',body:data});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      resetVideo();
      notice(videoStatus,button.value === 'true' ? 'ویدیو منتشر شد.' : 'پیش‌نویس ذخیره شد.');
      await load();
    } catch (error) { notice(videoStatus,error.message,true); }
    finally {button.disabled = false;}
  });
  eventForm.addEventListener('submit',async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    try {
      const values = Object.fromEntries(new FormData(eventForm));
      await api('/admin/events',{...values,id:eventId,starts_at:start(),
        free:eventForm.elements.free.checked,registration_open:eventForm.elements.registration_open.checked,
        published:button.value === 'true'});
      resetEvent();
      notice(eventStatus,button.value === 'true' ? 'رویداد روی برد منتشر شد.' : 'پیش‌نویس ذخیره شد.');
      await load();
    } catch (error) {notice(eventStatus,error.message,true);}
    finally {button.disabled = false;}
  });
  await load().catch(error => notice(eventStatus,error.message,true));
}
