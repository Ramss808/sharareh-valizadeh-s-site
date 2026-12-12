const timeZone = 'Asia/Tehran';
const dayLength = 86_400_000;
const minOffset = 210 * 60_000;


export function iranDay(timestamp) {
  return Math.floor((timestamp + minOffset) / dayLength) * dayLength - minOffset;
}

function monthlyBounds(timestamp, partsFormat, months) {
  const part = partsFormat.formatToParts(timestamp).find(entry => entry.type === 'day');
  const first = iranDay(timestamp) - (Number(part.value) - 1) * dayLength;
  let next = first + 28 * dayLength;
  while (months.format(next) === months.format(first)) next += dayLength;
  return {first,next};
}

function button(label, className) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.className = className;
  return node;
}

export function mountCalendar(container, {onSelect, locale = 'fa', available = null, now = Date.now(), selected = null, initialMonth = null}) {
  const language = locale === 'en' ? 'en-US' : 'fa-IR-u-ca-persian';
  const months = new Intl.DateTimeFormat(language,{timeZone,month:'long',year:'numeric'});
  const partsFormat = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'en-US-u-ca-persian',
    {timeZone,day:'numeric',month:'numeric',year:'numeric'});
  const longDay = new Intl.DateTimeFormat(language,{timeZone,dateStyle:'full'});
  const numbers = new Intl.NumberFormat(language);
  const weekdays = locale === 'en' ? [['Sat','Saturday'],['Sun','Sunday'],['Mon','Monday'],['Tue','Tuesday'],['Wed','Wednesday'],['Thu','Thursday'],['Fri','Friday']] :
    [['ش','شنبه'],['ی','یکشنبه'],['د','دوشنبه'],['س','سه‌شنبه'],['چ','چهارشنبه'],['پ','پنجشنبه'],['ج','جمعه']];
  const today = iranDay(now);
  const last = iranDay(now + 90 * dayLength);
  let month = monthlyBounds(initialMonth ?? selected ?? today,partsFormat,months);
  return render();

  function render(focus = null) {
    const header = document.createElement('div');
    header.className = 'calendar-header';
    const prev = button(locale === 'en' ? 'Previous month' : 'ماه قبل', 'btn secondary small');
    const next = button(locale === 'en' ? 'Next month' : 'ماه بعد', 'btn secondary small');
    prev.disabled = month.first <= today;
    next.disabled = month.next > last;
    const caption = document.createElement('strong');
    caption.textContent = months.format(month.first);
    caption.setAttribute('aria-live', 'polite');
    header.append(prev, caption, next);
    const grid = document.createElement('div');
    grid.className = 'calendar-grid';
    for (const [short, full] of weekdays) {
      const label = document.createElement('abbr');
      label.title = full;
      label.textContent = short;
      grid.append(label);
    }
    const weekday = (new Date(month.first + minOffset).getUTCDay() + 1) % 7;
    for (let i = 0; i < weekday; i++) grid.append(document.createElement('span'));
    for (let date = month.first, day = 1; date < month.next; date += dayLength, day++) {
      const cell = button(numbers.format(day), 'calendar-day');
      cell.disabled = date < today || date > last || (available !== null && !available.has(date));
      cell.setAttribute('aria-label', longDay.format(date));
      cell.setAttribute('aria-pressed', String(date === selected));
      if (date === today) cell.setAttribute('aria-current','date');
      cell.addEventListener('click', () => {
        selected = date;
        grid.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
        cell.setAttribute('aria-pressed','true');
        onSelect(date);
      });
      grid.append(cell);
    }
    prev.addEventListener('click', () => { month = monthlyBounds(month.first - dayLength,partsFormat,months); render('prev'); });
    next.addEventListener('click', () => { month = monthlyBounds(month.next,partsFormat,months); render('next'); });
    container.replaceChildren(header, grid);
    if (focus) {
      const control = focus === 'prev' ? prev : next;
      (control.disabled ? grid.querySelector('button:not(:disabled)') ?? (focus === 'prev' ? next : prev) : control).focus();
    }
    return {get selected() { return selected; }, get month() { return month.first; }};
  }
}
