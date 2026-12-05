export interface CareerQuestion {
  id: string;
  index: number;
  category: string;
  en: string;
  fr: string;
  ar: string;
}

const QUESTION_SEEDS: Array<{ category: string; en: string; fr: string; ar: string }> = [
  // 1. Interests (6)
  { category: 'Interests', en: 'I enjoy exploring how complex systems or machines work.', fr: 'J’aime comprendre le fonctionnement des systèmes complexes ou des machines.', ar: 'أستمتع بفهم كيفية عمل الأنظمة المعقدة أو الآلات.' },
  { category: 'Interests', en: 'I read or watch documentaries about scientific breakthroughs in my free time.', fr: 'Je lis ou regarde des documentaires sur les découvertes scientifiques pendant mon temps libre.', ar: 'أقرأ أو أشاهد وثائقيات حول الاكتشافات العلمية في وقت فراغي.' },
  { category: 'Interests', en: 'I am drawn to understanding human behavior and why people make decisions.', fr: 'Je suis attiré(e) par la compréhension du comportement humain et des décisions.', ar: 'أنجذب إلى فهم السلوك البشري وأسباب اتخاذ الناس للقرارات.' },
  { category: 'Interests', en: 'I like following global economic news, startups, and market trends.', fr: 'J’aime suivre l’actualité économique, les startups et les tendances du marché.', ar: 'أحب متابعة الأخبار الاقتصادية العالمية والشركات الناشئة واتجاهات السوق.' },
  { category: 'Interests', en: 'I enjoy studying languages, literature, and cultural history.', fr: 'J’aime étudier les langues, la littérature et l’histoire culturelle.', ar: 'أستمتع بدراسة اللغات والأدب والتاريخ الثقافي.' },
  { category: 'Interests', en: 'I care deeply about environmental sustainability and urban planning.', fr: 'Je me soucie profondément de la durabilité environnementale et de l’urbanisme.', ar: 'أهتم بعمق بالاستدامة البيئية والتخطيط العمراني.' },

  // 2. Personality (6)
  { category: 'Personality', en: 'I remain calm and methodical when facing an unexpected deadline.', fr: 'Je reste calme et méthodique face à une échéance imprévue.', ar: 'أبقى هادئاً ومنهجياً عند مواجهة موعد نهائي غير متوقع.' },
  { category: 'Personality', en: 'I prefer structured plans over improvising at the last minute.', fr: 'Je préfère les plans structurés plutôt que d’improviser à la dernière minute.', ar: 'أفضل الخطط المنظمة على الارتجال في اللحظة الأخيرة.' },
  { category: 'Personality', en: 'I feel energized after collaborating with a lively group of peers.', fr: 'Je me sens stimulé(e) après avoir collaboré avec un groupe dynamique.', ar: 'أشعر بالحيوية بعد التعاون مع مجموعة نشيطة من الزملاء.' },
  { category: 'Personality', en: 'I naturally notice small details that others often overlook.', fr: 'Je remarque naturellement les petits détails que les autres négligent.', ar: 'ألاحظ بطبيعتي التفاصيل الصغيرة التي يغفل عنها الآخرون.' },
  { category: 'Personality', en: 'I adapt quickly when rules or priorities change suddenly.', fr: 'Je m’adapte rapidement lorsque les règles ou les priorités changent.', ar: 'أتكيف بسرعة عندما تتغير القواعد أو الأولويات فجأة.' },
  { category: 'Personality', en: 'I enjoy taking initiative rather than waiting for instructions.', fr: 'J’aime prendre des initiatives plutôt que d’attendre des consignes.', ar: 'أحب أخذ المبادرة بدلاً من انتظار التعليمات.' },

  // 3. Talents (6)
  { category: 'Talents', en: 'People often ask me to explain difficult concepts in simple terms.', fr: 'On me demande souvent d’expliquer des concepts difficiles simplement.', ar: 'غالباً ما يطلب مني الآخرون شرح المفاهيم الصعبة بطريقة مبسطة.' },
  { category: 'Talents', en: 'I can visualize 3D objects, spaces, or architectural layouts easily.', fr: 'Je visualise facilement des objets 3D, des espaces ou des plans architecturaux.', ar: 'أستطيع تخيل الأجسام ثلاثية الأبعاد والمساحات والمخططات المعمارية بسهولة.' },
  { category: 'Talents', en: 'I remember patterns, numbers, or musical sequences effortlessly.', fr: 'Je mémorise facilement des motifs, des nombres ou des séquences musicales.', ar: 'أتذكر الأنماط والأرقام أو التسلسلات الموسيقية بسهولة.' },
  { category: 'Talents', en: 'I express ideas persuasively in essays, debates, or presentations.', fr: 'J’exprime mes idées avec persuasion à l’écrit ou à l’oral.', ar: 'أعبر عن أفكاري بشكل مقنع في المقالات أو المناظرات أو العروض.' },
  { category: 'Talents', en: 'I quickly spot errors or inconsistencies in spreadsheets or reports.', fr: 'Je repère vite les erreurs ou incohérences dans un tableau ou rapport.', ar: 'أكتشف بسرعة الأخطاء أو التناقضات في الجداول أو التقارير.' },
  { category: 'Talents', en: 'I stay coordinated and focused during hands-on lab or craft work.', fr: 'Je reste précis(e) et concentré(e) lors des travaux pratiques ou manuels.', ar: 'أبقى دقيقاً ومركزاً أثناء الأعمال التطبيقية أو المختبرية.' },

  // 4. Creativity (6)
  { category: 'Creativity', en: 'I frequently sketch, design interfaces, or imagine original visual concepts.', fr: 'Je dessine souvent, conçois des interfaces ou imagine des concepts visuels.', ar: 'أرسم باستمرار أو أصمم واجهات أو أتخيل مفاهيم بصرية أصلية.' },
  { category: 'Creativity', en: 'I prefer open-ended assignments where I can invent my own approach.', fr: 'Je préfère les projets ouverts où je peux inventer ma propre approche.', ar: 'أفضل المشاريع المفتوحة التي تتيح لي ابتكار أسلوبي الخاص.' },
  { category: 'Creativity', en: 'I enjoy writing stories, scripts, or producing multimedia content.', fr: 'J’aime écrire des histoires, des scénarios ou produire du contenu multimédia.', ar: 'أستمتع بكتابة القصص أو السيناريوهات أو إنتاج محتوى متعدد الوسائط.' },
  { category: 'Creativity', en: 'I combine ideas from unrelated subjects to create something new.', fr: 'Je combine des idées de matières différentes pour créer quelque chose de neuf.', ar: 'أجمع بين أفكار من مواد مختلفة لابتكار شيء جديد.' },
  { category: 'Creativity', en: 'Aesthetics, color harmony, and typography matter a lot to me.', fr: 'L’esthétique, l’harmonie des couleurs et la typographie comptent beaucoup.', ar: 'تُهمني الجمالية وتناسق الألوان والخطوط كثيراً.' },
  { category: 'Creativity', en: 'I enjoy brainstorming unconventional solutions to everyday challenges.', fr: 'J’aime imaginer des solutions originales aux défis du quotidien.', ar: 'أستمتع بطرح حلول غير تقليدية لتحديات الحياة اليومية.' },

  // 5. Logical Reasoning (6)
  { category: 'Logical Reasoning', en: 'I love solving riddles, strategy games, or logic puzzles.', fr: 'J’adore résoudre des énigmes, des jeux de stratégie ou des casse-têtes.', ar: 'أحب حل الألغاز وألعاب الاستراتيجية ومسائل المنطق.' },
  { category: 'Logical Reasoning', en: 'I break big problems into smaller step-by-step rules before acting.', fr: 'Je décompose les grands problèmes en étapes logiques avant d’agir.', ar: 'أقسم المشكلات الكبيرة إلى خطوات منطقية صغيرة قبل التنفيذ.' },
  { category: 'Logical Reasoning', en: 'I verify claims using evidence and structured arguments rather than intuition.', fr: 'Je vérifie les affirmations par des preuves et arguments structurés.', ar: 'أتحقق من الادعاءات باستخدام الأدلة والحجج المنظمة بدلاً من الحدس.' },
  { category: 'Logical Reasoning', en: 'I enjoy spotting cause-and-effect chains in legal or scientific debates.', fr: 'J’aime identifier les liens de cause à effet dans les débats.', ar: 'أستمتع بتتبع سلاسل السبب والنتيجة في النقاشات القانونية أو العلمية.' },
  { category: 'Logical Reasoning', en: 'I feel satisfied when an argument is completely airtight and consistent.', fr: 'Je suis satisfait(e) lorsqu’un raisonnement est rigoureux et cohérent.', ar: 'أشعر بالرضا عندما يكون الاستدلال محكماً ومتسقاً تماماً.' },
  { category: 'Logical Reasoning', en: 'I compare pros and cons systematically before making major choices.', fr: 'Je compare systématiquement le pour et le contre avant de choisir.', ar: 'أقارن الإيجابيات والسلبيات بشكل منهجي قبل اتخاذ القرارات المهمة.' },

  // 6. Mathematics (6)
  { category: 'Mathematics', en: 'I enjoy working with algebra, calculus, and abstract equations.', fr: 'J’aime travailler avec l’algèbre, l’analyse et les équations abstraites.', ar: 'أستمتع بالعمل مع الجبر والتحليل والمعادلات المجردة.' },
  { category: 'Mathematics', en: 'Statistics and probability feel intuitive and exciting to me.', fr: 'Les statistiques et les probabilités me semblent intuitives et passionnantes.', ar: 'تبدو لي الإحصاءات والاحتمالات بديهية ومثيرة للاهتمام.' },
  { category: 'Mathematics', en: 'I enjoy proving mathematical theorems step by step.', fr: 'J’aime démontrer des théorèmes mathématiques étape par étape.', ar: 'أستمتع ببرهنة النظريات الرياضية خطوة بخطوة.' },
  { category: 'Mathematics', en: 'I like analyzing financial models, interest rates, or quantitative data.', fr: 'J’aime analyser des modèles financiers ou des données quantitatives.', ar: 'أحب تحليل النماذج المالية أو البيانات الكمية.' },
  { category: 'Mathematics', en: 'Geometry and spatial proofs are among my strongest areas.', fr: 'La géométrie et les démonstrations spatiales figurent parmi mes points forts.', ar: 'الهندسة والبراهين المكانية من أبرز نقاط قوتي.' },
  { category: 'Mathematics', en: 'I prefer assignments with exact, verifiable numerical answers.', fr: 'Je préfère les exercices ayant des réponses numériques exactes et vérifiables.', ar: 'أفضل التمارين التي لها إجابات رقمية دقيقة وقابلة للتحقق.' },

  // 7. Sciences (7)
  { category: 'Sciences', en: 'I am fascinated by physics laws, energy, optics, and mechanics.', fr: 'Je suis fasciné(e) par la physique, l’énergie, l’optique et la mécanique.', ar: 'تستهويني قوانين الفيزياء والطاقة والبصريات والميكانيك.' },
  { category: 'Sciences', en: 'Biology, genetics, and human anatomy deeply interest me.', fr: 'La biologie, la génétique et l’anatomie humaine m’intéressent profondément.', ar: 'تثير اهتمامي علوم الأحياء والوراثة وتشريح الإنسان بعمق.' },
  { category: 'Sciences', en: 'I enjoy chemistry experiments, reactions, and molecular structures.', fr: 'J’aime les expériences de chimie, les réactions et les structures moléculaires.', ar: 'أستمتع بتجارب الكيمياء والتفاعلات والبنى الجزيئية.' },
  { category: 'Sciences', en: 'Geology, climate science, and Earth ecosystems intrigue me.', fr: 'La géologie, la climatologie et les écosystèmes terrestres m’intriguent.', ar: 'تثير فضولي الجيولوجيا وعلوم المناخ والنظم البيئية.' },
  { category: 'Sciences', en: 'I enjoy formulating hypotheses and testing them through experiments.', fr: 'J’aime formuler des hypothèses et les tester expérimentalement.', ar: 'أستمتع بصياغة الفرضيات واختبارها عبر التجارب.' },
  { category: 'Sciences', en: 'Healthcare, medicine, and improving patient wellbeing appeal to me.', fr: 'La santé, la médecine et le bien-être des patients m’attirent.', ar: 'تجذبني الرعاية الصحية والطب وتحسين صحة المرضى.' },
  { category: 'Sciences', en: 'Astronomy, astrophysics, and space exploration inspire my curiosity.', fr: 'L’astronomie, l’astrophysique et l’exploration spatiale éveillent ma curiosité.', ar: 'يلهمني علم الفلك والفيزياء الفلكية واستكشاف الفضاء.' },

  // 8. Technology (7)
  { category: 'Technology', en: 'I enjoy writing code, building websites, or automating repetitive tasks.', fr: 'J’aime coder, créer des sites web ou automatiser des tâches.', ar: 'أستمتع بكتابة الشيفرات البرمجية أو بناء المواقع أو أتمتة المهام.' },
  { category: 'Technology', en: 'Artificial intelligence, data science, and robotics excite me.', fr: 'L’intelligence artificielle, la data science et la robotique me passionnent.', ar: 'يثير حماسي الذكاء الاصطناعي وعلوم البيانات والروبوتات.' },
  { category: 'Technology', en: 'I am curious about cybersecurity, networks, and protecting digital systems.', fr: 'Je m’intéresse à la cybersécurité, aux réseaux et à la protection des systèmes.', ar: 'لدي فضول حول الأمن السيبراني والشبكات وحماية الأنظمة الرقمية.' },
  { category: 'Technology', en: 'I enjoy learning new software tools quickly without needing a manual.', fr: 'J’apprends vite de nouveaux logiciels sans avoir besoin de manuel.', ar: 'أتعلم استخدام البرامج الجديدة بسرعة دون الحاجة لدليل.' },
  { category: 'Technology', en: 'I like building electronics, microcontrollers, or IoT prototypes.', fr: 'J’aime assembler des circuits électroniques, microcontrôleurs ou prototypes IoT.', ar: 'أحب بناء الدوائر الإلكترونية والمتحكمات الدقيقة والنماذج الذكية.' },
  { category: 'Technology', en: 'I enjoy designing user experiences for mobile or web apps.', fr: 'J’aime concevoir l’expérience utilisateur d’applications mobiles ou web.', ar: 'أستمتع بتصميم تجربة المستخدم لتطبيقات الهاتف والويب.' },
  { category: 'Technology', en: 'Cloud computing and large-scale software architecture sound compelling to me.', fr: 'Le cloud computing et l’architecture logicielle à grande échelle m’attirent.', ar: 'تجذبني الحوسبة السحابية وهندسة البرمجيات واسعة النطاق.' },

  // 9. Communication (6)
  { category: 'Communication', en: 'I feel confident speaking in front of a class or large audience.', fr: 'Je suis à l’aise pour parler devant une classe ou un grand public.', ar: 'أشعر بالثقة عند التحدث أمام القسم أو جمهور كبير.' },
  { category: 'Communication', en: 'I listen carefully to others and summarize differing viewpoints fairly.', fr: 'J’écoute attentivement les autres et résume leurs points de vue avec justesse.', ar: 'أستمع بعناية للآخرين وألخص وجهات النظر المختلفة بإنصاف.' },
  { category: 'Communication', en: 'I enjoy negotiating agreements where everyone feels heard.', fr: 'J’aime négocier des accords où chacun se sent écouté.', ar: 'أستمتع بالتفاوض للوصول إلى اتفاقات يشعر فيها الجميع بالتقدير.' },
  { category: 'Communication', en: 'I communicate clearly across multiple languages (Arabic, French, English).', fr: 'Je communique clairement dans plusieurs langues (arabe, français, anglais).', ar: 'أتواصل بوضوح بعدة لغات (العربية والفرنسية والإنجليزية).' },
  { category: 'Communication', en: 'I enjoy mentoring, tutoring, or teaching classmates.', fr: 'J’aime accompagner, encadrer ou aider mes camarades dans leurs cours.', ar: 'أستمتع بتوجيه زملائي أو تدريسهم ومساعدتهم في دروسهم.' },
  { category: 'Communication', en: 'Media, journalism, and public relations interest me.', fr: 'Les médias, le journalisme et les relations publiques m’intéressent.', ar: 'تثير اهتمامي مجالات الإعلام والصحافة والعلاقات العامة.' },

  // 10. Leadership (6)
  { category: 'Leadership', en: 'I step up to coordinate group projects when nobody else takes charge.', fr: 'Je prends naturellement la coordination des projets de groupe.', ar: 'أبادر إلى تنسيق مشاريع المجموعة عندما لا يتولى أحد القيادة.' },
  { category: 'Leadership', en: 'I know how to motivate teammates and keep morale high.', fr: 'Je sais motiver mes coéquipiers et maintenir un bon moral.', ar: 'أعرف كيف أحفز أعضاء الفريق وأحافظ على روح معنوية عالية.' },
  { category: 'Leadership', en: 'I can make tough decisions responsibly when a team disagrees.', fr: 'Je sais prendre des décisions responsables lorsque l’équipe diverge.', ar: 'أستطيع اتخاذ قرارات مسؤولة عند اختلاف آراء الفريق.' },
  { category: 'Leadership', en: 'I enjoy organizing school clubs, events, or community initiatives.', fr: 'J’aime organiser des clubs scolaires, événements ou initiatives associatives.', ar: 'أستمتع بتنظيم الأندية المدرسية والفعاليات والمبادرات المجتمعية.' },
  { category: 'Leadership', en: 'I delegate tasks fairly based on each person’s strengths.', fr: 'Je répartis les tâches équitablement selon les forces de chacun.', ar: 'أوزع المهام بعدالة وفق نقاط قوة كل فرد.' },
  { category: 'Leadership', en: 'I take full accountability when a project I lead hits an obstacle.', fr: 'J’assume pleinement la responsabilité lorsqu’un projet rencontre un obstacle.', ar: 'أتحمل المسؤولية الكاملة عندما يواجه المشروع الذي أقوده عقبة.' },

  // 11. Entrepreneurship (6)
  { category: 'Entrepreneurship', en: 'I often spot unmet needs and imagine businesses that could solve them.', fr: 'Je repère souvent des besoins non satisfaits et imagine des entreprises pour y répondre.', ar: 'غالباً ما ألاحظ حاجات غير ملباة وأتخيل مشاريع تجارية لحلها.' },
  { category: 'Entrepreneurship', en: 'I am willing to take calculated risks to build something original.', fr: 'Je suis prêt(e) à prendre des risques calculés pour bâtir un projet original.', ar: 'أنا مستعد للمخاطرة المدروسة لبناء مشروع أصيل.' },
  { category: 'Entrepreneurship', en: 'I enjoy pitching ideas and convincing others to support a vision.', fr: 'J’aime présenter des idées et convaincre d’autres personnes de soutenir une vision.', ar: 'أستمتع بعرض الأفكار وإقناع الآخرين بدعم رؤية معينة.' },
  { category: 'Entrepreneurship', en: 'Understanding budgets, pricing, and revenue models interests me.', fr: 'Comprendre les budgets, les prix et les modèles économiques m’intéresse.', ar: 'يهتم تفكيري بفهم الميزانيات والتسعير ونماذج الإيرادات.' },
  { category: 'Entrepreneurship', en: 'I would enjoy running my own company or startup one day.', fr: 'J’aimerais un jour diriger ma propre entreprise ou startup.', ar: 'يسرني أن أدير شركتي الخاصة أو مشروعي الناشئ يوماً ما.' },
  { category: 'Entrepreneurship', en: 'I turn setbacks into quick feedback to improve my next attempt.', fr: 'Je transforme les échecs en retours rapides pour améliorer l’essai suivant.', ar: 'أحوّل الإخفاقات إلى دروس سريعة لتحسين محاولتي التالية.' },

  // 12. Teamwork (6)
  { category: 'Teamwork', en: 'I achieve better results working closely with a team than alone.', fr: 'J’obtiens de meilleurs résultats en équipe que seul(e).', ar: 'أحقق نتائج أفضل عند العمل ضمن فريق مقارنة بالعمل الفردي.' },
  { category: 'Teamwork', en: 'I respect diverse perspectives even when they challenge my assumptions.', fr: 'Je respecte les points de vue différents même s’ils bousculent mes idées.', ar: 'أحترم وجهات النظر المتنوعة حتى عندما تختلف مع قناعاتي.' },
  { category: 'Teamwork', en: 'I actively support teammates who are struggling with their part.', fr: 'J’aide activement mes coéquipiers en difficulté sur leur partie.', ar: 'أساند بنشاط زملائي في الفريق عندما يواجهون صعوبة في مهامهم.' },
  { category: 'Teamwork', en: 'I share credit generously when a team succeeds.', fr: 'Je partage généreusement le mérite lorsqu’une équipe réussit.', ar: 'أشارك التقدير بسخاء عندما ينجح الفريق.' },
  { category: 'Teamwork', en: 'I keep teammates informed promptly about progress and blockers.', fr: 'J’informe rapidement l’équipe de l’avancement et des blocages.', ar: 'أُطلع الفريق باستمرار على التقدم والعوائق.' },
  { category: 'Teamwork', en: 'I enjoy cross-disciplinary collaboration (e.g., tech + design + business).', fr: 'J’aime collaborer entre disciplines (tech, design, gestion).', ar: 'أستمتع بالتعاون متعدد التخصصات (التقنية والتصميم والأعمال).' },

  // 13. Problem-Solving (6)
  { category: 'Problem-Solving', en: 'When something breaks, I enjoy diagnosing the root cause.', fr: 'Quand quelque chose tombe en panne, j’aime en chercher la cause profonde.', ar: 'عندما يتعطل شيء ما، أستمتع بتشخيص السبب الجذري.' },
  { category: 'Problem-Solving', en: 'I stay persistent when a math or coding problem takes hours to crack.', fr: 'Je reste persévérant(e) face à un problème long à résoudre.', ar: 'أبقى مثابراً عندما يستغرق حل مسألة رياضية أو برمجية ساعات.' },
  { category: 'Problem-Solving', en: 'I enjoy optimizing workflows to save time and reduce errors.', fr: 'J’aime optimiser les processus pour gagner du temps et éviter les erreurs.', ar: 'أستمتع بتحسين مسارات العمل لتوفير الوقت وتقليل الأخطاء.' },
  { category: 'Problem-Solving', en: 'I look for second-order consequences before implementing a fix.', fr: 'J’analyse les conséquences indirectes avant d’appliquer une solution.', ar: 'أفكر في النتائج غير المباشرة قبل تطبيق أي حل.' },
  { category: 'Problem-Solving', en: 'I enjoy troubleshooting emergencies calmly under pressure.', fr: 'J’aime résoudre les urgences calmement sous pression.', ar: 'أستمتع بمعالجة الطوارئ بهدوء تحت الضغط.' },
  { category: 'Problem-Solving', en: 'I test multiple solutions and compare them objectively.', fr: 'Je teste plusieurs solutions et les compare objectivement.', ar: 'أختبر عدة حلول وأقارن بينها بموضوعية.' },

  // 14. Professional Interests (6)
  { category: 'Professional Interests', en: 'I can see myself working in engineering, aviation, or renewable energy.', fr: 'Je me vois travailler dans l’ingénierie, l’aéronautique ou les énergies renouvelables.', ar: 'أرى نفسي أعمل في الهندسة أو الطيران أو الطاقات المتجددة.' },
  { category: 'Professional Interests', en: 'I am attracted to law, diplomacy, governance, or public policy.', fr: 'Je suis attiré(e) par le droit, la diplomatie ou les politiques publiques.', ar: 'تنجذب اهتماماتي نحو القانون أو الدبلوماسية أو السياسات العمومية.' },
  { category: 'Professional Interests', en: 'Medicine, pharmacy, dentistry, or biotechnology appeal strongly to me.', fr: 'La médecine, la pharmacie ou les biotechnologies m’attirent fortement.', ar: 'يجذبني الطب أو الصيدلة أو التكنولوجيا الحيوية بقوة.' },
  { category: 'Professional Interests', en: 'Finance, audit, management consulting, or corporate strategy interest me.', fr: 'La finance, l’audit, le conseil ou la stratégie d’entreprise m’intéressent.', ar: 'تثير اهتمامي المالية والتدقيق والاستشارات واستراتيجية الشركات.' },
  { category: 'Professional Interests', en: 'Architecture, industrial design, or urban engineering excite me.', fr: 'L’architecture, le design industriel ou le génie urbain m’enthousiasment.', ar: 'يثير حماسي الهندسة المعمارية والتصميم الصناعي والهندسة الحضرية.' },
  { category: 'Professional Interests', en: 'Education, psychology, or social impact leadership matter to me.', fr: 'L’éducation, la psychologie ou l’impact social comptent pour moi.', ar: 'يهمني قطاع التعليم أو علم النفس أو القيادة ذات الأثر الاجتماعي.' },

  // 15. Values (7)
  { category: 'Values', en: 'Making a direct positive difference in my community is a top priority.', fr: 'Avoir un impact positif direct sur ma communauté est une priorité.', ar: 'إحداث أثر إيجابي مباشر في مجتمعي أولوية قصوى لدي.' },
  { category: 'Values', en: 'Financial stability and predictable career growth matter strongly to me.', fr: 'La stabilité financière et l’évolution de carrière comptent beaucoup.', ar: 'الاستقرار المالي والنمو المهني المستقر مهمان جداً بالنسبة لي.' },
  { category: 'Values', en: 'Intellectual freedom and lifelong learning drive my career goals.', fr: 'La liberté intellectuelle et l’apprentissage continu guident mes choix.', ar: 'الحرية الفكرية والتعلم مدى الحياة يوجهان أهدافي المهنية.' },
  { category: 'Values', en: 'Ethical integrity and transparency are non-negotiable in any workplace.', fr: 'L’intégrité éthique et la transparence sont non négociables pour moi.', ar: 'النزاهة الأخلاقية والشفافية غير قابلتين للتفاوض في أي بيئة عمل.' },
  { category: 'Values', en: 'Work-life balance and time for family are essential to my happiness.', fr: 'L’équilibre vie pro/vie perso et le temps en famille sont essentiels.', ar: 'التوازن بين العمل والحياة الشخصية والوقت مع الأسرة أساسي لسعادتي.' },
  { category: 'Values', en: 'Recognition for excellence and high achievement motivates me.', fr: 'La reconnaissance de l’excellence et de la réussite me motive.', ar: 'التقدير للتميز والإنجاز العالي يحفزني.' },
  { category: 'Values', en: 'I value international mobility and working across cultures.', fr: 'Je valorise la mobilité internationale et le travail interculturel.', ar: 'أُقدّر التنقل الدولي والعمل عبر الثقافات.' },

  // 16. Preferred Work Environments (7)
  { category: 'Preferred Work Environments', en: 'I thrive in high-tech offices, research labs, or digital studios.', fr: 'Je m’épanouis dans les bureaux tech, laboratoires ou studios numériques.', ar: 'أزدهر في المكاتب التقنية أو مختبرات الأبحاث أو الاستوديوهات الرقمية.' },
  { category: 'Preferred Work Environments', en: 'I prefer active fieldwork (hospitals, construction sites, field surveys) over sitting all day.', fr: 'Je préfère le terrain actif (hôpitaux, chantiers, enquêtes) au bureau fixe.', ar: 'أفضل العمل الميداني النشط على الجلوس طوال اليوم في المكتب.' },
  { category: 'Preferred Work Environments', en: 'I enjoy remote or hybrid flexible work with autonomous deadlines.', fr: 'J’apprécie le travail hybride ou à distance avec une grande autonomie.', ar: 'أستمتع بالعمل المرن عن بُعد أو الهجين مع استقلالية في المواعيد.' },
  { category: 'Preferred Work Environments', en: 'I prefer fast-paced dynamic environments over quiet routine settings.', fr: 'Je préfère les environnements dynamiques et rapides aux routines calmes.', ar: 'أفضل البيئات الديناميكية سريعة الوتيرة على الروتين الهادئ.' },
  { category: 'Preferred Work Environments', en: 'I work best in quiet, focused academic or analytical environments.', fr: 'Je travaille mieux dans des environnements calmes et analytiques.', ar: 'أعمل بأفضل شكل في بيئات أكاديمية أو تحليلية هادئة ومركزة.' },
  { category: 'Preferred Work Environments', en: 'I enjoy structured institutions with clear mentorship and progression.', fr: 'J’apprécie les institutions structurées offrant mentorat et progression claire.', ar: 'أفضل المؤسسات المنظمة ذات الإرشاد والمسار المهني الواضح.' },
  { category: 'Preferred Work Environments', en: 'I love environments where travel, conferences, or client visits are frequent.', fr: 'J’aime les métiers impliquant des déplacements, conférences ou visites clients.', ar: 'أحب البيئات التي تتضمن سفراً ومؤتمرات وزيارات ميدانية متكررة.' },
];

export const FUTURE_ME_QUESTIONS: CareerQuestion[] = QUESTION_SEEDS.map((q, idx) => ({
  id: `q${idx + 1}`,
  index: idx + 1,
  ...q,
}));

export const FUTURE_ME_CATEGORIES: string[] = Array.from(
  new Set(FUTURE_ME_QUESTIONS.map((q) => q.category))
);
