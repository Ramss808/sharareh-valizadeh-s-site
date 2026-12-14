const specialties = [
  [
    ['ازدواج و روابط زوجین', 'Marriage and relationships'],
    [
      ['مشاوره ازدواج، پیش از ازدواج و پس از ازدواج', 'Premarital and postmarital counseling'],
      ['مشاوره و حل تعارض زوجین (زوج‌درمانی)', 'Couples therapy and conflict resolution'],
      ['مشاوره خیانت و آسیب‌های رابطه عاطفی', 'Counseling for infidelity and relationship difficulties'],
      ['مشاوره طلاق', 'Divorce counseling'],
      ['بهبود روابط نزدیک بین‌فردی در نوجوانان و بزرگسالان، شامل روابط خانوادگی، عاطفی و شکست عاطفی', 'Close interpersonal relationships for teens and adults, including family relationships, romantic relationships and breakups'],
    ],
  ],
  [
    ['مشاوره فردی و سلامت روان', 'Individual counseling and mental health'],
    [
      ['مشاوره فردی برای رشد و توسعه فردی', 'Individual counseling for personal growth'],
      ['درمان اضطراب، استرس و افسردگی', 'Therapy for anxiety, stress and depression'],
      ['درمان اختلالات اضطرابی و حملات پنیک', 'Therapy for anxiety disorders and panic attacks'],
      ['درمان تروماهای کوچک و بزرگ و آسیب‌های روانی ناشی از جنگ', 'Therapy for trauma and the psychological impact of war'],
      ['درمان اختلالات شخصیت، از جمله اختلال شخصیت خودشیفته و مرزی', 'Therapy for personality disorders, including narcissistic and borderline personality disorders'],
      ['مدیریت و کنترل خشم', 'Anger management'],
    ],
  ],
  [
    ['سلامت جنسی و روان‌تنی', 'Sexual and psychosomatic health'],
    [
      ['درمان اختلال عملکرد جنسی (سکس‌تراپی)', 'Sex therapy for sexual dysfunction'],
      ['درمان مشکلات سایکوسوماتیک (روان‌تنی)', 'Therapy for psychosomatic conditions'],
    ],
  ],
];

export function specialtyDescription(locale) {
  return locale === 'en'
    ? 'Explore counseling with Sharareh Vali Zadeh in Mashhad and online, including premarital counseling, couples therapy and schema therapy for anxiety and trauma.'
    : 'خدمات تخصصی شراره ولی زاده، روان‌شناس در مشهد: مشاوره پیش از ازدواج، زوج‌درمانی، مشاوره فردی و درمان اضطراب، افسردگی و تروما با رویکرد طرحواره‌درمانی.';
}

export function specialtiesPage(locale) {
  const english = locale === 'en';
  const language = Number(english);
  const heading = english ? 'Specialist counseling services' : 'خدمات تخصصی روان‌شناسی در مشهد و آنلاین';
  const approach = english ? 'Therapeutic approach: schema therapy' : 'رویکرد درمانی: طرحواره‌درمانی';
  return '<section class="wrap page"><h1>' + heading + '</h1><p class="lead">' + specialtyDescription(locale) +
    '</p><div class="cards specialty-cards">' + specialties.map(([title, topics]) =>
      '<section class="card"><h2>' + title[language] + '</h2><ul>' +
      topics.map(topic => '<li>' + topic[language] + '</li>').join('') + '</ul></section>'
    ).join('') + '</div><h2>' + approach + '</h2><p>' + (english
      ? 'Schema therapy explores recurring patterns in thoughts, emotions and relationships.'
      : 'در طرحواره‌درمانی، به الگوهای تکرارشونده در افکار، احساسات و روابط توجه می‌کنیم.') +
    '</p><div class="actions"><a class="btn" href="' + (english ? '/en/booking' : '/booking') + '">' +
    (english ? 'See available times' : 'مشاهده وقت‌های آزاد') + '</a></div></section>';
}
