const specialties = [
  [
    'marriage-relationships', 'ازدواج و روابط زوجین', 'Marriage and relationships',
    [
      ['marriage-counseling', 'مشاوره ازدواج، پیش از ازدواج و پس از ازدواج', 'Premarital and postmarital counseling'],
      ['couples-therapy', 'مشاوره و حل تعارض زوجین (زوج‌درمانی)', 'Couples therapy and conflict resolution'],
      ['infidelity-counseling', 'مشاوره خیانت و آسیب‌های رابطه عاطفی', 'Counseling for infidelity and relationship difficulties'],
      ['divorce-counseling', 'مشاوره طلاق', 'Divorce counseling'],
      ['interpersonal-relationships', 'بهبود روابط نزدیک بین‌فردی در نوجوانان و بزرگسالان، شامل روابط خانوادگی، عاطفی و شکست عاطفی', 'Close interpersonal relationships for teens and adults, including family relationships, romantic relationships and breakups'],
    ],
  ],
  [
    'individual-mental-health', 'مشاوره فردی و سلامت روان', 'Individual counseling and mental health',
    [
      ['personal-growth', 'مشاوره فردی برای رشد و توسعه فردی', 'Individual counseling for personal growth'],
      ['anxiety-stress-depression', 'درمان اضطراب، استرس و افسردگی', 'Therapy for anxiety, stress and depression'],
      ['panic-disorders', 'درمان اختلالات اضطرابی و حملات پنیک', 'Therapy for anxiety disorders and panic attacks'],
      ['trauma-therapy', 'درمان تروماهای کوچک و بزرگ و آسیب‌های روانی ناشی از جنگ', 'Therapy for trauma and the psychological impact of war'],
      ['personality-disorders', 'درمان اختلالات شخصیت، از جمله اختلال شخصیت خودشیفته و مرزی', 'Therapy for personality disorders, including narcissistic and borderline personality disorders'],
      ['anger-management', 'مدیریت و کنترل خشم', 'Anger management'],
    ],
  ],
  [
    'sexual-psychosomatic-health', 'سلامت جنسی و روان‌تنی', 'Sexual and psychosomatic health',
    [
      ['sex-therapy', 'درمان اختلال عملکرد جنسی (سکس‌تراپی)', 'Sex therapy for sexual dysfunction'],
      ['psychosomatic-conditions', 'درمان مشکلات سایکوسوماتیک (روان‌تنی)', 'Therapy for psychosomatic conditions'],
    ],
  ],
];

export function specialtyDescription(locale) {
  return locale === 'en'
    ? 'Explore counseling with Sharareh Vali Zadeh in Mashhad and online, including premarital counseling, couples therapy and schema therapy for anxiety and trauma.'
    : 'خدمات تخصصی شراره ولی زاده، روان‌شناس در مشهد: مشاوره پیش از ازدواج، زوج‌درمانی، مشاوره فردی و درمان اضطراب، افسردگی و تروما با رویکرد طرحواره‌درمانی.';
}

export function specialtyTopics() {
  return specialties.flatMap(([, group, , topics]) => topics.map(([id, name, english]) => ({id, name, english, group})));
}

function specialtyLink(locale, topic, articles) {
  const [id, fa, en] = topic;
  const prefix = locale === 'en' ? '/en' : '';
  const articleId = articles.get(id);
  const href = articleId ? '/articles/' + encodeURIComponent(articleId) : '/articles?service=' + id;
  return '<a href="' + prefix + href + '">' + (locale === 'en' ? en : fa) + '</a>';
}

export function specialtiesMenu(locale, articles) {
  const english = locale === 'en';
  const name = english ? 'Services' : 'خدمات';
  const label = english ? 'Show service categories' : 'نمایش دسته‌های خدمات';
  return '<div class="services-nav" id="services-nav"><div class="services-nav-trigger"><a href="' +
    (english ? '/en/services' : '/services') + '">' + name + '</a>' +
    '<button type="button" class="services-nav-toggle" aria-label="' + label +
    '" aria-expanded="false" aria-controls="service-categories" hidden><span aria-hidden="true">▾</span></button></div>' +
    '<ul class="services-nav-panel" id="service-categories" hidden>' + specialties.map(([id, fa, en, topics]) =>
      '<li class="services-nav-group"><button type="button" class="services-nav-category" aria-expanded="false" aria-controls="service-' +
      id + '">' + (english ? en : fa) + '</button><ul class="services-nav-topics" id="service-' + id + '" hidden>' +
      topics.map(topic => '<li>' + specialtyLink(locale, topic, articles) + '</li>').join('') + '</ul></li>'
    ).join('') + '</ul></div>';
}

export function specialtiesPage(locale, articles) {
  const english = locale === 'en';
  const heading = english ? 'Specialist counseling services' : 'خدمات تخصصی روان‌شناسی در مشهد و آنلاین';
  const approach = english ? 'Therapeutic approach: schema therapy' : 'رویکرد درمانی: طرحواره‌درمانی';
  return '<section class="wrap page"><h1>' + heading + '</h1><p class="lead">' + specialtyDescription(locale) +
    '</p><div class="cards specialty-cards">' + specialties.map(([, fa, en, topics]) =>
      '<section class="card"><h2>' + (english ? en : fa) + '</h2><ul>' +
      topics.map(topic => '<li>' + specialtyLink(locale, topic, articles) + '</li>').join('') + '</ul></section>'
    ).join('') + '</div><h2>' + approach + '</h2><p>' + (english
      ? 'Schema therapy explores recurring patterns in thoughts, emotions and relationships.'
      : 'در طرحواره‌درمانی، به الگوهای تکرارشونده در افکار، احساسات و روابط توجه می‌کنیم.') +
    '</p><div class="actions"><a class="btn" href="' + (english ? '/en/booking' : '/booking') + '">' +
    (english ? 'See available times' : 'مشاهده وقت‌های آزاد') + '</a></div></section>';
}
