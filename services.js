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

export function specialtiesPage(locale, articles, fees = '') {
  const english = locale === 'en';
  const heading = english ? 'Specialist counseling services' : 'مشاوره فردی و زوج‌درمانی در مشهد';
  const approach = english ? 'Therapeutic approach: schema therapy' : 'رویکرد درمانی: طرحواره‌درمانی';
  return '<section class="wrap page"><h1>' + heading + '</h1><p class="lead">' + specialtyDescription(locale) +
    '</p>' + (english ? `
    <h2>Which appointment should I book?</h2>
    <p>For a private conversation about anxiety or your own experience of a relationship, choose an individual session in person, online or by phone. If you both want to work on a recurring disagreement together, choose an in-person couples session.</p>
    <p>Before booking, <a class="quiet" href="/en#about">check Sharareh Vali Zadeh’s credentials</a> or <a class="quiet" href="#visit">get directions to the Khayyam Boulevard office</a>.</p>` : `
    <h2>جلسه فردی بگیرم یا زوج‌درمانی؟</h2>
    <p>اگر می‌خواهید درباره اضطراب یا تجربه خودتان از یک رابطه به‌تنهایی صحبت کنید، جلسه فردی را انتخاب کنید. این جلسه می‌تواند حضوری، آنلاین یا تلفنی باشد. اگر هر دو می‌خواهید روی اختلافی تکراری کار کنید و با هم در جلسه حاضر می‌شوید، گزینه زوج‌درمانی حضوری را انتخاب کنید.</p>
    <p>پیش از رزرو می‌توانید <a class="quiet" href="/#about">سوابق و پروانه شراره ولی‌زاده</a> یا <a class="quiet" href="#visit">نشانی و مسیر مطب در بلوار خیام مشهد</a> را ببینید.</p>`) +
    fees + '<div class="cards specialty-cards">' + specialties.map(([, fa, en, topics]) =>
      '<section class="card"><h2>' + (english ? en : fa) + '</h2><ul>' +
      topics.map(topic => '<li>' + specialtyLink(locale, topic, articles) + '</li>').join('') + '</ul></section>'
    ).join('') + '</div><h2>' + approach + '</h2><p>' + (english
      ? 'Schema therapy explores recurring patterns in thoughts, emotions and relationships.'
      : 'در طرحواره‌درمانی، به الگوهای تکرارشونده در افکار، احساسات و روابط توجه می‌کنیم.') +
    '</p><div class="actions"><a class="btn" href="' + (english ? '/en/booking' : '/booking') + '">' +
    (english ? 'See available times' : 'مشاهده وقت‌های آزاد') + '</a></div></section>';
}

// Editorial prompts for the original service guides only.
const guidePrompts = {
  'marriage-counseling': ['couples-therapy',
    'قبل از ازدواج چطور درباره پول حرف بزنیم؟', 'یک موقعیت مشخص را تصور کنید. اگر درآمد یکی از ما برای سه ماه قطع شود، کدام هزینه‌ها را تغییر می‌دهیم؟ هر نفر جداگانه پاسخ بدهد. جایی که انتظارها فرق دارد، موضوع خوبی برای جلسه است.',
    'How can we talk about money before marriage?', 'Imagine one income stops for three months. Which expenses would you change? Write your answers separately and take a difference in expectations to the session.'],
  'couples-therapy': ['interpersonal-relationships',
    'اگر همیشه سر یک موضوع بحث می‌کنیم، از کجا شروع کنیم؟', 'آخرین بحث را در سه جمله توصیف کنید. مثلاً «دیر رسید، فکر کردم وقتم برایش مهم نیست، دیگر حرف نزدم.» در جلسه می‌توانید اتفاق، برداشت و واکنش خود را جداگانه بررسی کنید. اگر از واکنش طرف مقابل می‌ترسید، ابتدا خصوصی با متخصص صحبت کنید.',
    'Where do we start if we keep having the same argument?', 'Describe the last disagreement in three steps. “They arrived late. I felt my time did not matter. I stopped talking.” Bring the event, interpretation and reaction to the session. If you fear your partner’s response, speak privately with a professional first.'],
  'infidelity-counseling': ['couples-therapy',
    'آیا باید قبل از جلسه درباره ادامه رابطه تصمیم بگیرم؟', 'می‌توانید با یک سؤال کوتاه شروع کنید. «برای اینکه این هفته بتوانم بخوابم و به کارهایم برسم، چه حمایت و چه مرزی لازم دارم؟» تصمیم درباره آینده رابطه می‌تواند موضوع جلسات بعدی باشد.',
    'Do I need to decide whether to stay before the first session?', 'You can start by asking what support and boundaries would help you sleep and get through this week. Decisions about the relationship can wait for a later conversation.'],
  'divorce-counseling': ['interpersonal-relationships',
    'برای صحبت با فرزندم درباره جدایی چه آماده کنم؟', 'دو فهرست کوتاه از تغییرات قطعی و موضوعات نامعلوم تهیه کنید. مثلاً چه کسی کودک را از مدرسه می‌گیرد؟ در جلسه درباره توضیح متناسب با سن کودک و پرهیز از وعده‌های نامطمئن سؤال کنید.',
    'How can I prepare to talk to a child about separation?', 'List what will change and what is still uncertain, such as who will collect the child from school. Ask how to explain this at the child’s age without making promises you may not be able to keep.'],
  'interpersonal-relationships': ['personal-growth',
    'چطور خواسته‌ام را روشن‌تر بیان کنم؟', 'یک گلایه را به یک درخواست مشخص تبدیل کنید. مثلاً «وقتی درباره روزم حرف می‌زنم، می‌شود چند دقیقه فقط گوش بدهی؟» اگر گفتنش سخت است، همان جمله را برای تمرین به جلسه ببرید.',
    'How do I make a clearer request?', 'Try turning a complaint into one specific request. “When I talk about my day, could you just listen for a few minutes?” If saying it feels difficult, rehearse it in a session.'],
  'personal-growth': ['interpersonal-relationships',
    'هدف مشاوره فردی را چطور مشخص کنم؟', 'از خودتان بپرسید اگر تغییری رخ بدهد، در یک روز عادی چه رفتاری از من دیده می‌شود؟ مثلاً «قبل از قبول مسئولیت تازه، برای فکر کردن زمان می‌خواهم.» این مثال را برای بررسی پیشرفت نگه دارید.',
    'How can I choose a goal for counseling?', 'Ask what you would do differently on an ordinary day. For example, “I ask for time to think before taking on a new responsibility.” Keep the example to discuss progress.'],
  'anxiety-stress-depression': ['panic-disorders',
    'برای توضیح اضطراب یا افت خلق چه بگویم؟', 'یک روز اخیر را مرور کنید. نگرانی یا بی‌انرژی بودن چه زمانی بیشتر شد؟ چه کاری را عقب انداختید؟ خواب و تمرکزتان چطور بود؟ همین مثال‌ها کمک می‌کنند اثر مشکل بر زندگی روزمره روشن شود.',
    'How can I describe anxiety or low mood?', 'Think of one recent day. When did worry or low energy increase? What did you put off? How were sleep and concentration? These details show how symptoms affect daily life.'],
  'panic-disorders': ['anxiety-stress-depression',
    'پس از حمله پنیک چه نکاتی را به متخصص بگویم؟', 'وقتی در وضعیت امن هستید، زمان شروع، مدت علائم و موقعیت‌هایی را که بعداً از آن‌ها دوری کرده‌اید یادداشت کنید. درد جدید یا شدید قفسه سینه، غش یا تنگی نفس شدید نیاز به ارزیابی فوری پزشکی دارد. در ایران با ۱۱۵ تماس بگیرید.',
    'What should I describe after a panic attack?', 'Once safe, note when symptoms began, how long they lasted and what you have avoided since. New or severe chest pain, fainting or severe breathlessness require urgent medical attention. In Iran call 115.'],
  'trauma-therapy': ['anxiety-stress-depression',
    'اگر آمادگی تعریف اتفاق را ندارم چه بگویم؟', 'می‌توانید بگویید «فعلاً می‌خواهم درباره خوابم و واکنشم به صداها صحبت کنم.» پیش از ورود به جزئیات با درمانگر توافق کنید که چطور درخواست مکث کنید.',
    'What if I am not ready to describe what happened?', 'You might say, “For now I want to talk about my sleep and how I react to sounds.” Agree on a way to ask for a pause before discussing details.'],
  'personality-disorders': ['interpersonal-relationships',
    'چطور درباره یک الگوی تکراری حرف بزنم؟', 'دو موقعیت متفاوت را انتخاب کنید که در آن‌ها واکنش مشابهی داشته‌اید. بنویسید چه انتظاری داشتید و بعد چه شد. از روی یک رفتار نمی‌توان برای خود یا دیگری تشخیص گذاشت.',
    'How can I describe a recurring pattern?', 'Choose two different situations where you reacted similarly. Write down what you expected and what happened. One behavior cannot establish a diagnosis for you or anyone else.'],
  'anger-management': ['interpersonal-relationships',
    'اولین نشانه خشم را چطور پیدا کنم؟', 'لحظه قبل از بالا رفتن صدا را مرور کنید. آیا فک‌تان را فشار دادید یا تندتر حرف زدید؟ در جلسه برای همان لحظه یک جمله تمرین کنید، مثلاً «به چند دقیقه مکث نیاز دارم.»',
    'How can I spot early signs of anger?', 'Recall the moment before your voice rose. Did your jaw tighten or your speech speed up? Rehearse a phrase for that moment, such as “I need a few minutes to pause.”'],
  'sex-therapy': ['couples-therapy',
    'اگر صحبت درباره مسائل جنسی سخت باشد چه کنم؟', 'می‌توانید ابتدا درباره محرمانگی و حدود آن سؤال کنید. اگر درد یا تغییر جسمی تازه‌ای دارید، برای بررسی علت پزشکی هم به پزشک مراجعه کنید.',
    'What if discussing sexual concerns feels difficult?', 'Start by asking about confidentiality and its limits. If you have pain or a new physical change, also see a medical professional for assessment.'],
  'psychosomatic-conditions': ['anxiety-stress-depression',
    'چه اطلاعاتی برای جلسه مفید است؟', 'شرح علائم، بررسی‌های پزشکی قبلی و زمان‌هایی را که نشانه‌ها بیشتر یا کمتر می‌شوند همراه داشته باشید. هم‌زمانی علائم با فشار روانی علت آن‌ها را مشخص نمی‌کند. علائم تازه یا رو به تشدید را با پزشک مطرح کنید.',
    'What information should I bring?', 'Bring notes about symptoms, previous medical assessments and when symptoms change. Stress occurring at the same time does not establish a cause. Discuss new or worsening symptoms with a medical professional.']
};

// Additional reading for the three original Persian guides.
const reading = {
  'couples-therapy': [
    ['همسرم نمی‌خواهد به مشاوره بیاید؛ از کجا شروع کنم؟',
     'فرض کنید بعد از یک بحث طولانی، پیشنهاد مشاوره می‌دهید و جواب می‌شنوید «باز هم قرار است من مقصر باشم؟» شاید اولین قدم این باشد که در زمانی آرام بپرسید چه چیزی در جلسه برای او نگران‌کننده است. اگر مایل بود، هدف خودتان را هم با یک مثال کوتاه توضیح بدهید.',
     'مثلاً بگویید «دوست دارم وقتی درباره پول حرف می‌زنیم، بتوانیم تا آخر به حرف هم گوش بدهیم. حاضری یک جلسه درباره همین موضوع صحبت کنیم؟» برای جواب دادن فرصت بدهید. شرکت در جلسه مشترک به انتخاب هر دو نفر بستگی دارد.'],
    ['اگر تنها بروم چه چیزی را می‌توانم بررسی کنم؟',
     'در جلسه فردی می‌توانید روی سهم خودتان در گفت‌وگو، نیازها و مرزهایتان کار کنید. مثلاً وقتی طرف مقابل بحث را قطع می‌کند، چه چیزی برای شما سخت‌تر است؟ شنیده نشدن، یا اینکه نمی‌دانید چه زمانی به موضوع برمی‌گردید؟ پاسخ به این سؤال می‌تواند خواسته‌تان را روشن‌تر کند.',
     'اگر از واکنش شریک زندگی‌تان می‌ترسید یا با تهدید، خشونت یا کنترل اجباری روبه‌رو هستید، امنیت خودتان را در اولویت بگذارید. پیش از پیشنهاد جلسه مشترک، در فضایی امن و خصوصی با متخصص درباره گزینه‌های حمایت صحبت کنید.']
  ],
  'marriage-counseling': [
    ['قبل از ازدواج هر دو گفتیم «مسئولیت‌ها مشترک است». منظورمان یکی بود؟',
     'یک هفته شلوغ را تصور کنید. هر دو دیر به خانه می‌رسید، خرید خانه مانده و یکی از والدین هم به همراهی نیاز دارد. هر نفر جداگانه بنویسد چه کارهایی باید انجام شود، چه کسی متوجه نیاز به انجامشان می‌شود و چه کسی پیگیری می‌کند. گاهی اختلاف اصلی بر سر همین پیگیری است.',
     'پاسخ‌ها را کنار هم بگذارید. اگر یکی می‌گوید «هر وقت به من بگویی کمک می‌کنم» و دیگری انتظار دارد کارها بدون یادآوری انجام شوند، یک موضوع مشخص برای مشاوره پیدا کرده‌اید.'],
    ['سه پرسش برای وقتی که جواب‌ها فرق دارند',
     '۱. کدام بخش این تصمیم برای من مهم است و دلیلش چیست؟ مثلاً نزدیک بودن به خانواده برایم به معنای کمک گرفتن است یا مسئولیت مراقبت؟',
     '۲. در چه شرایطی حاضرم نظرم را عوض کنم؟ اگر شغل یکی از ما تغییر کند، درباره محل زندگی چطور تصمیم می‌گیریم؟',
     '۳. اگر به توافق نرسیم، چه تصمیمی را می‌توانیم عقب بیندازیم و چه چیزی را لازم است پیش از ازدواج روشن کنیم؟ برای جلسه اول یک مورد اختلاف و یک مورد توافق همراه بیاورید.']
  ],
  'anxiety-stress-depression': [
    ['چرا درست وقتی چراغ را خاموش می‌کنم، نگرانی‌ها شروع می‌شوند؟',
     'گاهی در طول روز کارها فرصت فکر کردن به یک نگرانی را نمی‌دهند. شب که محیط آرام می‌شود، همان فکر بیشتر به چشم می‌آید. مثلاً یک پیام کوتاه از مدیرتان با مضمون «فردا صحبت کنیم» ممکن است ذهنتان را تا نیمه‌شب درگیر کند. از روی یک شب دشوار نمی‌شود علت بی‌خوابی یا وجود یک اختلال را تعیین کرد.'],
    ['یک نمونه یادداشت برای گفت‌وگو درباره نگرانی شبانه',
     'اتفاقی که افتاد — ساعت هشت پیام رسید. موضوع جلسه فردا را نمی‌دانم.',
     'برداشت من — فکر کردم شاید از کارم ناراضی‌اند. چند بار پیام‌هایم را مرور کردم و دیرتر خوابیدم.',
     'کاری که می‌توانم فردا انجام بدهم — صبح می‌پرسم لازم است چه چیزی برای جلسه آماده کنم.',
     'اگر نوشتن برایتان مفید است، این سه جمله را پیش از رفتن به تخت امتحان کنید. اگر نوشتن خودش به مرور طولانی نگرانی‌ها تبدیل می‌شود، می‌توانید آن را کنار بگذارید.'],
    ['چه زمانی درباره اضطراب با روان‌شناس صحبت کنم؟',
     'اگر نگرانی مکرر خواب، تمرکز یا رابطه‌هایتان را مختل کرده یا باعث کنار گذاشتن کارهای معمول شده، می‌توانید برای ارزیابی کمک بگیرید. لازم نیست قبل از مراجعه برای تجربه‌تان اسم دقیقی پیدا کنید. اگر بی‌خوابی ادامه دارد، درباره علت‌های جسمی احتمالی و داروهای مصرفی هم با پزشک گفت‌وگو کنید.']
  ]
};

export function guideSection(article, locale, links) {
  const id = article.service_id;
  if (article.id !== 'guide-' + id || !Object.hasOwn(guidePrompts,id)) return '';
  const [related, faQuestion, faAnswer, enQuestion, enAnswer] = guidePrompts[id];
  const en = locale === 'en';
  const topic = specialtyTopics().find(item => item.id === related);
  const target = links.get(related);
  const next = target && topic ? '<p>' + (en ? 'Related reading · ' : 'مطالعه مرتبط · ') +
    '<a class="quiet" href="' + (en ? '/en' : '') + '/articles/' + encodeURIComponent(target) + '">' +
    (en ? topic.english : topic.name) + '</a></p>' : '';
  const extra = en ? '' : (reading[id] ?? []).map(([question,...paragraphs]) =>
    '<section><h2 class="article-title">' + question + '</h2>' +
    paragraphs.map(text => '<p>' + text + '</p>').join('') + '</section>'
  ).join('');
  return extra + '<section class="notice"><h2 class="article-title">' + (en ? enQuestion : faQuestion) +
    '</h2><p>' + (en ? enAnswer : faAnswer) + '</p>' + next + '</section>';
}
