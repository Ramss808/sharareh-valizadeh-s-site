ALTER TABLE articles ADD COLUMN sources_json TEXT NOT NULL DEFAULT '[]';

-- Add the initial service reading list without replacing an existing published article.

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-marriage-counseling',
  'در مشاوره پیش از ازدواج و پس از ازدواج درباره چه حرف می‌زنیم؟',
  'ازدواج و روابط زوجین',
  'از توقعات و تصمیم‌های مشترک تا اختلاف‌هایی که بعد از ازدواج پیش می‌آیند.',
  'پیش از ازدواج، گفت‌وگو دربارهٔ پول، فرزندآوری، کار، محل زندگی و رابطه با خانواده‌ها به هر دو نفر فرصت می‌دهد توقعاتشان را روشن کنند. بهتر است به‌جای پرسش کلی «با هم تفاهم داریم؟» سراغ موقعیت‌های واقعی بروید. مثلاً اگر یکی از ما بخواهد شهرش را عوض کند، چه چیزهایی را با هم بررسی می‌کنیم؟

بعد از ازدواج، موضوع جلسه ممکن است تقسیم مسئولیت‌ها، فاصله عاطفی یا تغییری مثل تولد فرزند باشد. مشاور کمک می‌کند الگوی گفت‌وگو را ببینید و یک تغییر قابل‌اجرا برای زندگی روزمره انتخاب کنید، مثل تعیین زمان هفتگی برای مرور تصمیم‌های مشترک.

برای جلسهٔ اول، هر نفر می‌تواند یک موضوع مهم، یک نگرانی و یک امیدش برای رابطه را یادداشت کند. تصمیم نهایی دربارهٔ ازدواج یا ادامهٔ رابطه با خود شماست.',
  1,
  unixepoch() * 1000 - 0,
  'What happens in premarital and postmarital counseling?',
  'Marriage and relationships',
  'From expectations and shared decisions to disagreements that arise after marriage.',
  'Before marriage, talking about money, children, work, where you might live and family boundaries can bring expectations into the open. Instead of asking whether you are compatible in general, try a real scenario. What would you consider together if one of you wanted to move?

After marriage, sessions may address responsibilities, emotional distance or a change such as having a child. A counselor can help you notice how you talk and choose an everyday change, such as a weekly conversation about shared decisions.

For the first session, each person can write down one important subject, one concern and one hope. Decisions about marrying or continuing the relationship remain yours.',
  'marriage-counseling',
  '[["پژوهش مروری آموزش ازدواج و رابطه","Review of marriage and relationship education","https://doi.org/10.1037/a0012584"],["مشاوره رابطه، مؤسسهٔ ریلِیت","Relationship counseling — Relate","https://www.relate.org.uk/what-we-do/counselling/relationship-counselling"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'marriage-counseling')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-couples-therapy',
  'زوج‌درمانی چطور به حل تعارض کمک می‌کند؟',
  'ازدواج و روابط زوجین',
  'چطور می‌شود یک بحث تکراری را به گفت‌وگویی تبدیل کرد که در آن هر دو نفر شنیده شوند؟',
  'ممکن است بحث هر بار با موضوع متفاوتی شروع شود اما به یک جای آشنا برسد. یکی برای حرف زدن اصرار می‌کند و دیگری سکوت می‌کند. در زوج‌درمانی، هر دو نفر فرصت دارند بگویند در آن لحظه چه تجربه‌ای دارند. درمانگر کمک می‌کند چرخهٔ بحث را قدم‌به‌قدم ببینند.

یکی از تمرین‌ها این است که یک اتفاق مشخص را توصیف کنید و بعد احساس و خواسته‌تان را بگویید. مثلاً «وقتی بدون خبر دیر می‌رسی نگران می‌شوم. می‌توانی یک پیام کوتاه بدهی؟» طرف مقابل هم می‌تواند اول چیزی را که شنیده خلاصه کند و بعد پاسخ خودش را بگوید.

اگر در رابطه ترس، تهدید یا خشونت وجود دارد، قبل از تمرین مشترک، دربارهٔ ایمنی و گزینه‌های کمک فردی با یک متخصص صحبت کنید.',
  1,
  unixepoch() * 1000 - 1,
  'How can couples therapy help with conflict?',
  'Marriage and relationships',
  'How can both people feel heard during a disagreement that keeps coming back?',
  'Arguments can start with different subjects but end in the same place: one person presses to talk and the other goes quiet. In couples therapy each person can describe what that moment is like for them. The therapist helps trace the cycle step by step.

One exercise is to name a specific event, then say how you felt and what you are asking for. For example: “When you are late and I haven’t heard from you, I worry. Could you send a short message?” The other person can summarize what they heard before responding.

If there is fear, violence or intimidation, speak individually with a professional about safety and support before trying joint exercises.',
  'couples-therapy',
  '[["مشاوره رابطه، مؤسسهٔ ریلِیت","Relationship counseling — Relate","https://www.relate.org.uk/what-we-do/counselling/relationship-counselling"],["روابط سالم و سلامت روان، خدمات سلامت بریتانیا","Healthy relationships — NHS","https://www.nhs.uk/every-mind-matters/lifes-challenges/maintaining-healthy-relationships-and-mental-wellbeing/"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'couples-therapy')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-infidelity-counseling',
  'بعد از خیانت از کجا شروع کنیم؟',
  'ازدواج و روابط زوجین',
  'چطور در روزهای اول از خودتان مراقبت کنید و برای تصمیم بعدی وقت بگیرید.',
  'بعد از باخبر شدن از خیانت، خشم، غم، گیجی یا سخت شدن خواب ممکن است پیش بیاید. اگر شرایط امن است، به خودتان زمان بدهید و از فردی قابل اعتماد کمک بگیرید. می‌توانید پرسش‌هایی را که ذهنتان را مشغول کرده بنویسید و بعد تصمیم بگیرید کدام را برای گفت‌وگوی اول مطرح کنید.

مشاوره فردی می‌تواند برای فهمیدن احساسات و روشن کردن مرزها شروع مناسبی باشد. اگر هر دو نفر تصمیم به گفت‌وگوی مشترک بگیرند، درمانگر می‌تواند به صحبت دربارهٔ مسئولیت، صداقت و شرایط بازسازی اعتماد کمک کند. این مسیر به زمان، انتخاب و رفتار هر دو نفر بستگی دارد.

اگر قرار است گفت‌وگویی داشته باشید، از قبل دربارهٔ زمان و جای آن توافق کنید. در صورت ترس از تهدید یا خشونت، اول راهی امن برای دریافت کمک پیدا کنید.',
  1,
  unixepoch() * 1000 - 2,
  'Where do you start after infidelity?',
  'Marriage and relationships',
  'How to look after yourself in the early days and make space for decisions.',
  'After discovering infidelity, people may feel angry, sad or confused, and sleep may become difficult. If it is safe, take time and reach out to someone you trust. Writing down questions can help you choose what to address in the first conversation.

Individual counseling can help you sort through feelings and decide on boundaries. If both partners choose to meet together, a therapist can support conversations about accountability, honesty and the conditions for rebuilding trust. The process takes time and depends on each person’s choices and actions.

If you plan to talk, agree on when and where. If you fear threats or violence, find a safe way to get support first.',
  'infidelity-counseling',
  '[["ترمیم رابطه پس از خیانت، مایو کلینیک","Mending a relationship after infidelity — Mayo Clinic","https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/infidelity/art-20048424"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'infidelity-counseling')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-divorce-counseling',
  'مشاوره طلاق چه کمکی می‌کند؟',
  'ازدواج و روابط زوجین',
  'چطور تصمیم‌ها و نگرانی‌های جدایی را مرحله‌به‌مرحله بررسی کنیم؟',
  'در دوران جدایی ممکن است هم‌زمان درگیر غم، خشم و کارهای روزمره باشید. در مشاوره می‌توانید موضوع‌های فوری را از تصمیم‌هایی که زمان بیشتری لازم دارند جدا کنید و دربارهٔ راه‌های کم کردن تنش، حمایت گرفتن و نظم دادن دوباره به زندگی حرف بزنید.

اگر فرزند دارید، به زبان ساده و متناسب با سنش بگویید چه بخش‌هایی از زندگی روزمره تغییر می‌کند و چه چیزهایی سر جای خود می‌ماند. کودک را پیام‌رسان اختلاف‌های بزرگسالان نکنید. برنامهٔ نسبتاً ثابت و امکان پرسیدن سؤال هم می‌تواند به او کمک کند.

برای مسائل حقوقی از متخصص همان حوزه کمک بگیرید. اگر نگرانی امنیتی وجود دارد، می‌شود مشاوره را فردی شروع کرد و دربارهٔ راه‌های ایمن هماهنگی صحبت کرد.',
  1,
  unixepoch() * 1000 - 3,
  'How can divorce counseling help?',
  'Marriage and relationships',
  'How to work through decisions and worries about separation one step at a time.',
  'During separation, grief and anger may sit alongside practical tasks. Counseling can help you separate urgent concerns from decisions that need time, and discuss ways to reduce tension, ask for support and rebuild everyday routines.

If you have children, explain in age-appropriate terms what will change and what will stay familiar. Keep them out of adult disagreements and avoid using them as messengers. A predictable routine and room to ask questions can help.

Seek legal advice for legal decisions. If there are safety concerns, individual counseling can provide a place to discuss safer ways of coordinating.',
  'divorce-counseling',
  '[["فرزندان و طلاق، آکادمی روان‌پزشکی کودک و نوجوان آمریکا","Children and divorce — AACAP","https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Children-and-Divorce-001.aspx"],["مشاوره رابطه و جدایی، مؤسسهٔ ریلِیت","Relationship counseling and separation — Relate","https://www.relate.org.uk/what-we-do/counselling/relationship-counselling"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'divorce-counseling')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-interpersonal-relationships',
  'چطور رابطه‌های نزدیک را بهتر کنیم؟',
  'ازدواج و روابط زوجین',
  'گوش دادن، بیان نیازها و تعیین مرز در رابطه‌های خانوادگی و عاطفی.',
  'رابطهٔ نزدیک به توجه، احترام و فرصت برای گفت‌وگو نیاز دارد. یک شروع ساده این است که وقتی دیگری حرف می‌زند بپرسید «درست فهمیدم که…؟» و بعد فهم خودتان را خلاصه کنید. می‌توانید با نظرش مخالف باشید و همچنان نشان بدهید حرفش را شنیده‌اید.

مرز گذاشتن یعنی دربارهٔ چیزی که برایتان قابل‌قبول است روشن حرف بزنید. نوجوان ممکن است دربارهٔ حریم خصوصی گوشی‌اش حرف بزند و یک بزرگسال دربارهٔ زمان تماس‌ها. درخواست مشخص و قابل‌اجرا، مثل تعیین زمان مناسب برای گفت‌وگو، از جمله‌های کلی کاربردی‌تر است.

بعد از شکست عاطفی، وقت گذاشتن برای دوستان قابل اعتماد و برگشتن تدریجی به برنامه‌های روزمره می‌تواند کمک‌کننده باشد. اگر تحقیر، کنترل یا تهدید تکرار می‌شود، با یک فرد امن یا متخصص در میان بگذارید.',
  1,
  unixepoch() * 1000 - 4,
  'How can we improve close relationships?',
  'Marriage and relationships',
  'Listening, expressing needs and setting boundaries with family and partners.',
  'Close relationships need attention, respect and room to talk. A simple way to start is to check what you heard: “Have I got this right?” You can disagree while still showing that you have listened.

Setting a boundary means explaining clearly what feels acceptable to you. A teen might want to talk about phone privacy and an adult about when to call. A specific, realistic request, such as choosing a better time to talk, is easier to act on.

After a breakup, spending time with trusted friends and gradually returning to ordinary routines can help. If humiliation, control or threats recur, talk to a trusted person or a professional.',
  'interpersonal-relationships',
  '[["رابطه‌های سالم و سلامت روان، خدمات سلامت بریتانیا","Healthy relationships — NHS","https://www.nhs.uk/every-mind-matters/lifes-challenges/maintaining-healthy-relationships-and-mental-wellbeing/"],["روابط سالم نوجوانان، مرکز کنترل بیماری‌های آمریکا","Healthy teen relationships — CDC","https://www.cdc.gov/intimate-partner-violence/php/datingmatters/index.html"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'interpersonal-relationships')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-personal-growth',
  'رشد فردی در مشاوره از کجا شروع می‌شود؟',
  'مشاوره فردی و سلامت روان',
  'انتخاب یک هدف روشن و تمرین یک تغییر کوچک در زندگی روزمره.',
  'رشد فردی می‌تواند با موضوعی ملموس شروع شود، مثل سخت بودن نه گفتن یا به تعویق انداختن یک تصمیم. در جلسهٔ مشاوره می‌توانید بررسی کنید این موقعیت کجا تکرار می‌شود و دوست دارید دفعهٔ بعد چه انتخابی داشته باشید.

هدف کوچک را طوری بنویسید که بتوانید انجامش را ببینید. به‌جای «می‌خواهم بهتر شوم»، بگویید «این هفته برای یک درخواست غیرضروری زمان فکر می‌گیرم». آخر هفته نگاه کنید چه چیزی کمک کرد و کجا لازم است تمرین را تغییر دهید.

یاد گرفتن مهارتی تازه، فعالیت بدنی متناسب و وقت گذاشتن برای ارتباط‌های حمایتی هم می‌توانند بخشی از برنامه باشند. برای شروع، همان یک تغییری را انتخاب کنید که با شرایط فعلی‌تان جور درمی‌آید.',
  1,
  unixepoch() * 1000 - 5,
  'Where does personal growth start in counseling?',
  'Individual counseling and mental health',
  'Choose a clear goal and practice one small change in everyday life.',
  'Personal growth can start with something concrete, such as finding it hard to say no or putting off a decision. In counseling you can look at where the situation recurs and what choice you would like to have next time.

Choose a small goal you can observe. Instead of “I want to do better,” try “This week I will ask for time to think about one nonessential request.” At the end of the week, notice what helped and what you might adjust.

Learning a skill, moving in a way that suits you and making time for supportive relationships can also be part of the plan. Start with one change that fits your circumstances.',
  'personal-growth',
  '[["پنج گام برای سلامت روان، خدمات سلامت بریتانیا","Five steps to mental wellbeing — NHS","https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/five-steps-to-mental-wellbeing/"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'personal-growth')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-anxiety-stress-depression',
  'استرس، اضطراب و افسردگی چه تفاوتی دارند؟',
  'مشاوره فردی و سلامت روان',
  'چند نشانهٔ رایج و اینکه چه وقت بهتر است کمک بگیریم.',
  'استرس می‌تواند واکنش به فشار مشخصی مثل مشکلات کاری یا خانوادگی باشد. اضطراب بیشتر خودش را به شکل نگرانی یا ترس نشان می‌دهد و گاهی بعد از گذشت موقعیت هم ادامه دارد. افسردگی می‌تواند با غم ماندگار یا از دست دادن علاقه به کارهایی که قبلاً لذت‌بخش بودند همراه شود. این حالت‌ها ممکن است با هم اتفاق بیفتند.

به مدت، شدت و اثر نشانه‌ها بر خواب، کار و روابط توجه کنید. اگر خلق پایین یا بی‌علاقگی در بیشتر روزها دست‌کم دو هفته ادامه داشت، یا نگرانی و فشار زندگی روزمره را مختل کردند، برای ارزیابی اقدام کنید. یادداشت کردن زمان شروع و الگوی نشانه‌ها، گفت‌وگوی اول را آسان‌تر می‌کند.

کمک می‌تواند شامل روان‌درمانی و بسته به ارزیابی، مداخلهٔ پزشکی باشد. برنامهٔ درمان با توجه به وضعیت هر فرد تعیین می‌شود.',
  1,
  unixepoch() * 1000 - 6,
  'How do stress, anxiety and depression differ?',
  'Individual counseling and mental health',
  'Common signs and when it makes sense to seek help.',
  'Stress can be a response to a clear pressure, such as work or family problems. Anxiety often shows up as worry or fear and may continue after the situation passes. Depression may involve lasting low mood or loss of interest in things that used to be enjoyable. These experiences can overlap.

Notice how long symptoms last, how intense they are and what they do to sleep, work and relationships. Seek an assessment if low mood or loss of interest lasts most days for at least two weeks, or if worry and pressure disrupt everyday life. Tracking when symptoms began can help at the first appointment.

Support may include psychological therapy and, depending on the assessment, medical treatment. The plan is tailored to the person.',
  'anxiety-stress-depression',
  '[["افسردگی، سازمان جهانی بهداشت","Depression — WHO","https://www.who.int/news-room/fact-sheets/detail/depression"],["اختلالات اضطرابی، سازمان جهانی بهداشت","Anxiety disorders — WHO","https://www.who.int/news-room/fact-sheets/detail/anxiety-disorders"],["استرس، سازمان جهانی بهداشت","Stress — WHO","https://www.who.int/news-room/questions-and-answers/item/stress"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'anxiety-stress-depression')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-panic-disorders',
  'حملهٔ پنیک چیست و چه وقت باید کمک بگیریم؟',
  'مشاوره فردی و سلامت روان',
  'تپش قلب، احساس خفگی یا ترس شدید ناگهانی را چطور بررسی کنیم؟',
  'حملهٔ پنیک ممکن است ناگهان آغاز شود. تپش قلب، لرزش، سرگیجه، تنگی نفس یا ترس شدید از نشانه‌هایی‌اند که بعضی افراد تجربه می‌کنند. وقتی حمله‌ها تکرار شوند، نگرانی از حملهٔ بعدی گاهی باعث می‌شود فرد از بعضی مکان‌ها یا فعالیت‌ها دوری کند.

این نشانه‌ها می‌توانند علت جسمی هم داشته باشند. اگر درد شدید یا تازهٔ قفسهٔ سینه، غش یا تنگی نفس شدید دارید، فوراً کمک پزشکی بگیرید. اگر نشانه‌ها پرتکرار شده‌اند، ارزیابی پزشکی یا روان‌شناختی می‌تواند به تشخیص علت کمک کند.

در ارزیابی، زمان و موقعیت حمله‌ها و تأثیرشان بر کار یا رفت‌وآمد را توضیح دهید. برای اختلال پنیک درمان‌های مؤثری از جمله درمان شناختی‌رفتاری وجود دارد و متخصص کمک می‌کند گزینهٔ مناسب را پیدا کنید.',
  1,
  unixepoch() * 1000 - 7,
  'What is a panic attack and when should you seek help?',
  'Individual counseling and mental health',
  'How to make sense of sudden fear, a racing heart or shortness of breath.',
  'A panic attack can begin suddenly. Some people experience a racing heart, shaking, dizziness, shortness of breath or intense fear. When attacks recur, fear of another one can lead someone to avoid places or everyday activities.

Physical conditions can cause similar symptoms. Get urgent medical help for severe or new chest pain, fainting or serious breathing difficulty. If episodes are recurring, a medical or psychological assessment can help determine what is happening.

At an assessment, describe when attacks occur and what they change about work, travel or everyday life. Effective treatments for panic disorder include cognitive behavioral therapy. A clinician can help choose an approach.',
  'panic-disorders',
  '[["اختلال پنیک، خدمات سلامت بریتانیا","Panic disorder — NHS","https://www.nhs.uk/mental-health/conditions/panic-disorder/"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'panic-disorders')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-trauma-therapy',
  'بعد از تجربهٔ آسیب‌زا یا جنگ چطور کمک بگیریم؟',
  'مشاوره فردی و سلامت روان',
  'دربارهٔ واکنش‌های پس از حادثه، حمایت اولیه و زمان ارزیابی تخصصی.',
  'بعد از تجربهٔ جنگ یا حادثه‌ای ترسناک، خواب به‌هم‌ریخته، یادآوری ناخواستهٔ اتفاق یا از جا پریدن با صدا می‌تواند رخ دهد. برای بسیاری از افراد، واکنش‌ها به‌تدریج کم می‌شوند. اگر امنیت هنوز برقرار نیست، اول به نیازهای فوری و پیدا کردن جایی امن و افراد قابل اتکا توجه کنید.

حمایت عملی می‌تواند از کارهای ساده شروع شود. مثلاً با فردی مطمئن تماس بگیرید، زمانی برای غذا و استراحت در برنامه بگذارید و اگر دنبال کردن خبرها حالتان را بدتر می‌کند، زمان آن را محدود کنید. در جلسه می‌توانید از اثر اتفاق بر زندگی امروزتان شروع کنید و دربارهٔ اینکه توضیح جزئیات چه زمانی برایتان ممکن است تصمیم بگیرید.

اگر خاطرات، کابوس‌ها یا پرهیز از موقعیت‌ها ادامه دارند، شدیدند یا زندگی‌تان را مختل کرده‌اند، ارزیابی متخصص سلامت روان می‌تواند قدم بعدی باشد.',
  1,
  unixepoch() * 1000 - 8,
  'How can you get help after trauma or war?',
  'Individual counseling and mental health',
  'Common reactions after an event, early support and when to seek assessment.',
  'After war or a frightening event, sleep can be disrupted, memories can intrude and unexpected sounds can feel startling. For many people these reactions ease over time. If danger is ongoing, prioritize immediate needs, a safer place and people you can rely on.

Practical support can begin with small things: contact someone you trust, make room for meals and rest, and limit news exposure if it makes distress worse. In therapy you can start with how the event affects life now and decide when you are ready to discuss details.

If intrusive memories, nightmares or avoidance persist, feel severe or interfere with daily life, a mental health assessment can be a next step.',
  'trauma-therapy',
  '[["آشنایی با واکنش‌های پس از تروما، مرکز ملی اختلال استرس پس از سانحهٔ آمریکا","Understanding PTSD — VA National Center for PTSD","https://www.ptsd.va.gov/understand/what/index.asp"],["راهنمای مدیریت استرس، سازمان جهانی بهداشت","Doing What Matters in Times of Stress — WHO","https://www.who.int/publications/i/item/9789240003927"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'trauma-therapy')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-personality-disorders',
  'اختلال شخصیت چیست و ارزیابی چطور انجام می‌شود؟',
  'مشاوره فردی و سلامت روان',
  'آشنایی ساده با الگوهای پایدار و نمونه‌هایی مثل اختلال شخصیت مرزی و خودشیفته.',
  'وقتی شیوهٔ فکر کردن، تجربهٔ احساسات یا رفتار در روابط برای مدتی طولانی و در موقعیت‌های مختلف مشکل جدی ایجاد کند، متخصص ممکن است اختلال شخصیت را بررسی کند. یک ویژگی یا رفتار منفرد برای تشخیص کافی نیست.

در اختلال شخصیت مرزی، دشواری در تنظیم هیجان‌ها و ناپایداری در روابط ممکن است بخشی از تصویر باشد. در اختلال شخصیت خودشیفته، بعضی الگوهای پایدار مثل نیاز شدید به تحسین و دشواری در توجه به تجربهٔ دیگران ممکن است دیده شوند. این نمونه‌ها برای برچسب‌زدن به خود یا اطرافیان کافی نیستند.

متخصص به سابقه، شرایط زندگی و مشکل‌هایی که فرد در عمل تجربه می‌کند توجه می‌کند. روان‌درمانی می‌تواند به شناخت الگوها و تمرین شیوه‌هایی برای تنظیم هیجان و بهبود رابطه‌ها کمک کند.',
  1,
  unixepoch() * 1000 - 9,
  'What are personality disorders and how are they assessed?',
  'Individual counseling and mental health',
  'A plain-language look at lasting patterns, including borderline and narcissistic personality disorders.',
  'When patterns of thinking, feeling or relating cause serious problems across settings over time, a clinician may assess for a personality disorder. A single trait or behavior is insufficient for a diagnosis.

Trouble regulating emotions and unstable relationships may be part of borderline personality disorder. In narcissistic personality disorder, persistent patterns can include a strong need for admiration and difficulty considering other people’s experiences. These examples alone are insufficient for labeling yourself or other people.

A clinician considers a person’s history, circumstances and practical difficulties. Psychotherapy can help someone understand patterns and practice skills for managing emotions and relationships.',
  'personality-disorders',
  '[["نشانه‌ها و انواع اختلال شخصیت، مایو کلینیک","Personality disorders — Mayo Clinic","https://www.mayoclinic.org/diseases-conditions/personality-disorders/symptoms-causes/syc-20354463"],["اختلالات شخصیت، خدمات سلامت بریتانیا","Personality disorders — NHS","https://www.nhs.uk/mental-health/conditions/personality-disorder/"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'personality-disorders')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-anger-management',
  'وقتی عصبانی می‌شویم، چه کنیم؟',
  'مشاوره فردی و سلامت روان',
  'شناخت نشانه‌های اولیهٔ خشم و تمرین یک مکث قبل از واکنش.',
  'نشانه‌های اولیهٔ خشم ممکن است گرم شدن صورت، سفت شدن عضلات، تپش قلب یا تند شدن لحن باشد. اگر این علامت‌ها را زود تشخیص دهید، می‌توانید پیش از بالا گرفتن بحث کمی مکث کنید. برای مثال بگویید «الان عصبانی‌ام. ده دقیقه فاصله بگیریم و بعد ادامه بدهیم». وقتی آمادگی داشتید، به گفت‌وگو برگردید.

بعد از آرام‌تر شدن، دربارهٔ یک اتفاق مشخص حرف بزنید و بگویید چه تغییری می‌خواهید. یادداشت کردن موقعیت‌هایی که خشم در آن‌ها بالا می‌رود، همراه با واکنش بدنی و کاری که انجام دادید، کمک می‌کند الگوها را ببینید.

اگر خشم بارها به آسیب، ترس یا مشکل در کار و رابطه منجر می‌شود، مشاوره یا یک برنامهٔ مدیریت خشم می‌تواند به تمرین راه‌های دیگر واکنش کمک کند. در موقعیت خطر، اول از درگیری فاصله بگیرید و کمک بگیرید.',
  1,
  unixepoch() * 1000 - 10,
  'What can we do when anger rises?',
  'Individual counseling and mental health',
  'Recognize early signs of anger and practice pausing before reacting.',
  'Early signs of anger may include feeling hot, tight muscles, a racing heart or a sharper tone. Noticing them early gives you a chance to pause. You might say, “I’m angry right now. Can we take ten minutes and come back to this?” Return to the conversation when you are ready.

Once calmer, name the specific event and say what change you are asking for. A short record of triggering situations, physical reactions and what you did can help you see patterns.

If anger repeatedly causes harm, fear or trouble at work or in relationships, counseling or anger management support can help you practice other responses. If anyone is in danger, move away from the confrontation and get help.',
  'anger-management',
  '[["کمک برای مدیریت خشم، خدمات سلامت بریتانیا","Help with anger — NHS","https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anger/"],["راه‌های مدیریت خشم، مایو کلینیک","Anger management — Mayo Clinic","https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/anger-management/art-20045434"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'anger-management')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-sex-therapy',
  'سکس‌تراپی چیست و جلسهٔ اول چگونه است؟',
  'سلامت جنسی و روان‌تنی',
  'آشنایی با گفت‌وگوی تخصصی دربارهٔ دشواری‌های جنسی و زمان پیگیری پزشکی.',
  'در سکس‌تراپی می‌شود دربارهٔ نگرانی‌هایی مثل تفاوت میل جنسی، اضطراب عملکرد یا مشکلاتی مانند درد هنگام رابطه صحبت کرد. در جلسهٔ اول، درمانگر معمولاً می‌پرسد مشکل از کی شروع شده، چه تأثیری بر شما دارد و دوست دارید چه تغییری اتفاق بیفتد. جلسه بر پایهٔ گفت‌وگوست و در صورت نیاز می‌توان برای جلسهٔ بعد تمرین خانگی پیشنهاد کرد.

بسته به دلیل مراجعه، جلسه می‌تواند فردی یا همراه شریک عاطفی باشد. پیش از شروع می‌توانید دربارهٔ محرمانگی، حدود جلسه و روشی که درمانگر پیشنهاد می‌کند سؤال کنید.

بعضی دشواری‌های جنسی ممکن است با بیماری، دارو یا عوامل جسمی ارتباط داشته باشند. به‌ویژه برای درد یا تغییر جسمی تازه، ارزیابی پزشکی هم اهمیت دارد و می‌تواند در کنار مشاوره انجام شود.',
  1,
  unixepoch() * 1000 - 11,
  'What is sex therapy and what happens in the first session?',
  'Sexual and psychosomatic health',
  'What a professional conversation about sexual difficulties can cover, and when to seek medical advice.',
  'Sex therapy can address concerns such as differences in desire, performance anxiety or pain during sex. At the first session the therapist usually asks when the difficulty began, how it affects you and what you want to change. Sessions are based on conversation, and the therapist may suggest practice at home.

Depending on the concern, you may attend on your own or with a partner. You can ask about confidentiality, the boundaries of the sessions and the therapist’s proposed approach.

Some sexual difficulties are associated with health conditions, medication or physical factors. A medical assessment is especially relevant when there is new pain or a new physical change and can take place alongside counseling.',
  'sex-therapy',
  '[["سکس‌تراپی و روند جلسه، مؤسسهٔ ریلِیت","Sex therapy — Relate","https://www.relate.org.uk/what-we-do/counselling/sex-therapy"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'sex-therapy')
ON CONFLICT(id) DO NOTHING;

INSERT INTO articles (id,title,category,summary,body,published,updated_at,title_en,category_en,summary_en,body_en,service_id,sources_json)
SELECT 'guide-psychosomatic-conditions',
  'نشانه‌های روان‌تنی چطور بررسی می‌شوند؟',
  'سلامت جنسی و روان‌تنی',
  'دربارهٔ نشانه‌های بدنی واقعی و جایگاه ارزیابی پزشکی و روان‌شناختی.',
  'درد، سرگیجه یا ناراحتی گوارشی می‌تواند واقعاً آزاردهنده باشد، حتی وقتی در بررسی اولیه علت مشخصی پیدا نشده است. خواب، فشار روانی و شرایط بدنی می‌توانند بر شدت نشانه‌ها اثر بگذارند. نسبت دادن همهٔ علامت‌ها به استرس از روی حدس ممکن است بررسی لازم را عقب بیندازد.

برای گفت‌وگو با پزشک، زمان و شدت نشانه، داروهای مصرفی و چیزهایی را که حالتان را بهتر یا بدتر می‌کنند یادداشت کنید. نشانهٔ تازه، شدید یا رو به بدتر شدن را برای ارزیابی پزشکی مطرح کنید.

مشاوره می‌تواند کنار مراقبت پزشکی به مدیریت فشار روانی و اثر نشانه‌ها بر فعالیت‌های روزمره کمک کند. هدف با توجه به وضعیت شما تعیین می‌شود، مثلاً بهتر شدن خواب یا برگشت تدریجی به یک فعالیت مهم.',
  1,
  unixepoch() * 1000 - 12,
  'How are psychosomatic symptoms assessed?',
  'Sexual and psychosomatic health',
  'Real physical symptoms and the roles of medical and psychological assessment.',
  'Pain, dizziness or digestive discomfort can be very disruptive even if an initial assessment does not find a clear cause. Sleep, stress and physical conditions can influence symptom severity. Assuming symptoms are due to stress can delay an assessment that is needed.

To prepare for a medical visit, note when symptoms happen, how severe they are, what medicines you take and what makes them better or worse. Bring new, severe or worsening symptoms to a medical professional’s attention.

Counseling alongside medical care can help manage stress and the effect of symptoms on daily activities. The aim depends on your situation, such as improving sleep or gradually returning to an important activity.',
  'psychosomatic-conditions',
  '[["نشانه‌های جسمی بدون علت مشخص، خدمات سلامت بریتانیا","Medically unexplained symptoms — NHS","https://www.nhs.uk/conditions/medically-unexplained-symptoms/"]]'
WHERE NOT EXISTS (SELECT 1 FROM articles WHERE published = 1 AND service_id = 'psychosomatic-conditions')
ON CONFLICT(id) DO NOTHING;
