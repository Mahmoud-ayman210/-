export type QuestionCategory =
  | 'general'
  | 'football'
  | 'sports'
  | 'movies'
  | 'history'
  | 'science'
  | 'puzzles'
  | 'religion';

export interface ServerQuestion {
  id: string;
  category: QuestionCategory;
  text: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  imageUrl: string;
  timeLimit: number;
  points: number;
}

export interface PublicQuestion {
  id: string;
  category: QuestionCategory;
  text: string;
  options: [string, string, string, string];
  imageUrl: string;
  timeLimit: number;
  points: number;
}

const INITIAL_QUESTIONS: ServerQuestion[] = [
  {
    id: 'q_gen_1',
    category: 'general',
    text: 'ما هي أكبر دولة عربية من حيث المساحة الجغرافية؟',
    options: ['المملكة العربية السعودية', 'الجزائر', 'السودان', 'مصر'],
    correctIndex: 1,
    explanation: 'تُعد الجزائر أكبر دولة عربية وأفريقية من حيث المساحة بنحو 2.38 مليون كيلومتر مربع.',
    imageUrl: '',
    timeLimit: 20,
    points: 100,
  },
  {
    id: 'q_gen_2',
    category: 'general',
    text: 'كم عدد ألوان قوس قزح الأساسية المرئية؟',
    options: ['5 ألوان', '6 ألوان', '7 ألوان', '8 ألوان'],
    correctIndex: 2,
    explanation: 'يتكون قوس قزح من سبعة ألوان: الأحمر والبرتقالي والأصفر والأخضر والأزرق والنيلي والبنفسجي.',
    imageUrl: '',
    timeLimit: 15,
    points: 100,
  },
  {
    id: 'q_gen_3',
    category: 'general',
    text: 'أي معدن يكون في الحالة السائلة عند درجة حرارة الغرفة القياسية؟',
    options: ['الرصاص', 'الزئبق', 'الألمنيوم', 'القصدير'],
    correctIndex: 1,
    explanation: 'الزئبق هو المعدن الوحيد الذي يبقى سائلاً في درجة حرارة الغرفة.',
    imageUrl: '',
    timeLimit: 20,
    points: 100,
  },
  {
    id: 'q_fb_1',
    category: 'football',
    text: 'أي منتخب فاز بأول بطولة لكأس العالم لكرة القدم عام 1930؟',
    options: ['البرازيل', 'إيطاليا', 'الأوروغواي', 'الأرجنتين'],
    correctIndex: 2,
    explanation: 'فازت الأوروغواي بأول نسخة من كأس العالم عام 1930 على أرضها بعد تغلبها على الأرجنتين.',
    imageUrl: '',
    timeLimit: 20,
    points: 120,
  },
  {
    id: 'q_fb_2',
    category: 'football',
    text: 'من هو الهداف التاريخي لبطولة دوري أبطال أوروبا؟',
    options: ['ليونيل ميسي', 'كريستيانو رونالدو', 'روبرت ليفاندوفسكي', 'كريم بنزيما'],
    correctIndex: 1,
    explanation: 'يتصدر كريستيانو رونالدو قائمة الهدافين التاريخيين لدوري أبطال أوروبا برصيد 140 هدفاً.',
    imageUrl: '',
    timeLimit: 20,
    points: 100,
  },
  {
    id: 'q_fb_3',
    category: 'football',
    text: 'في أي دولة عربية أُقيمت بطولة كأس العالم لكرة القدم 2022؟',
    options: ['الإمارات', 'قطر', 'المغرب', 'السعودية'],
    correctIndex: 1,
    explanation: 'استضافت دولة قطر كأس العالم 2022 كأول دولة عربية وشرق أوسطية تنظم البطولة.',
    imageUrl: '',
    timeLimit: 15,
    points: 100,
  },
  {
    id: 'q_sp_1',
    category: 'sports',
    text: 'كم عدد اللاعبين الأساسيين في فريق كرة السلة داخل الملعب؟',
    options: ['5 لاعبين', '6 لاعبين', '7 لاعبين', '9 لاعبين'],
    correctIndex: 0,
    explanation: 'يتكون كل فريق كرة سلة من 5 لاعبين داخل أرضية الملعب في الوقت نفسه.',
    imageUrl: '',
    timeLimit: 15,
    points: 100,
  },
  {
    id: 'q_sp_2',
    category: 'sports',
    text: 'كم تبلغ مسافة سباق الماراثون الأولمبي الرسمية تقريباً؟',
    options: ['21.1 كيلومتر', '35.5 كيلومتر', '42.195 كيلومتر', '50 كيلومتر'],
    correctIndex: 2,
    explanation: 'المسافة الرسمية المعتمدة لسباق الماراثون هي 42.195 كيلومتراً.',
    imageUrl: '',
    timeLimit: 20,
    points: 120,
  },
  {
    id: 'q_mov_1',
    category: 'movies',
    text: 'من هو مخرج فيلم «إنسبشن» (Inception) الشهير؟',
    options: ['ستيفن سبيلبرغ', 'كريستوفر نولان', 'جيمس كاميرون', 'دينيس فيلنوف'],
    correctIndex: 1,
    explanation: 'أخرج المخرج البريطاني كريستوفر نولان فيلم الخيال العلمي إنسبشن عام 2010.',
    imageUrl: '',
    timeLimit: 20,
    points: 100,
  },
  {
    id: 'q_mov_2',
    category: 'movies',
    text: 'في أي عام صدرت أولى حلقات مسلسل الرسوم المتحركة العربي الشهير «عدنان ولينا» مدبلجة للعربية؟',
    options: ['1975', '1981', '1989', '1994'],
    correctIndex: 1,
    explanation: 'تمت دبلجة مسلسل عدنان ولينا وعرضه عربياً في بداية الثمانينيات وتحديداً عام 1981.',
    imageUrl: '',
    timeLimit: 25,
    points: 150,
  },
  {
    id: 'q_his_1',
    category: 'history',
    text: 'من هو القائد الذي فتح مدينة القسطنطينية عام 1453م؟',
    options: ['صلاح الدين الأيوبي', 'محمد الفاتح', 'سليم الأول', 'قطز'],
    correctIndex: 1,
    explanation: 'فتح السلطان العثماني محمد الثاني (الفاتح) القسطنطينية عام 1453م.',
    imageUrl: '',
    timeLimit: 20,
    points: 100,
  },
  {
    id: 'q_his_2',
    category: 'history',
    text: 'ما هو أطول نهر في قارة أفريقيا؟',
    options: ['نهر الكونغو', 'نهر النيل', 'نهر النيجر', 'نهر الزمبيزي'],
    correctIndex: 1,
    explanation: 'يُعد نهر النيل أطول أنهار قارة أفريقيا ومن أطول أنهار العالم بطول يناهز 6650 كم.',
    imageUrl: '',
    timeLimit: 15,
    points: 100,
  },
  {
    id: 'q_his_3',
    category: 'history',
    text: 'في أي مدينة أندلسية يقع قصر الحمراء الشهير؟',
    options: ['قرطبة', 'إشبيلية', 'غرناطة', 'طليطلة'],
    correctIndex: 2,
    explanation: 'يقع قصر الحمراء في مدينة غرناطة جنوب إسبانيا ويُعد تحفة من العمارة الإسلامية.',
    imageUrl: '',
    timeLimit: 20,
    points: 120,
  },
  {
    id: 'q_sci_1',
    category: 'science',
    text: 'ما هو الرمز الكيميائي لعنصر الذهب في الجدول الدوري؟',
    options: ['Ag', 'Au', 'Fe', 'Gd'],
    correctIndex: 1,
    explanation: 'يرمز للذهب بالرمز Au المشتق من الكلمة اللاتينية Aurum.',
    imageUrl: '',
    timeLimit: 15,
    points: 100,
  },
  {
    id: 'q_sci_2',
    category: 'science',
    text: 'أي كوكب في المجموعة الشمسية يُعرف باسم «الكوكب الأحمر»؟',
    options: ['الزهرة', 'المشتري', 'المريخ', 'عطارد'],
    correctIndex: 2,
    explanation: 'يُلقب المريخ بالكوكب الأحمر بسبب وفرة أكسيد الحديد على سطحه.',
    imageUrl: '',
    timeLimit: 15,
    points: 100,
  },
  {
    id: 'q_sci_3',
    category: 'science',
    text: 'من هو العالم العربي المسلم الملقب بـ «أبو البصريات» وصاحب كتاب المناظر؟',
    options: ['ابن سينا', 'الحسن بن الهيثم', 'الخوارزمي', 'جابر بن حيان'],
    correctIndex: 1,
    explanation: 'الحسن بن الهيثم هو مؤلف كتاب المناظر ومؤسس علم البصريات الحديث والمنهج التجريبي.',
    imageUrl: '',
    timeLimit: 20,
    points: 120,
  },
  {
    id: 'q_puz_1',
    category: 'puzzles',
    text: 'ما العدد التالي في المتتالية المنطقية: 2، 6، 12، 20، 30، ...؟',
    options: ['38', '40', '42', '44'],
    correctIndex: 2,
    explanation: 'الفروق بين الأعداد تزيد بمقدار 2 في كل خطوة (+4، +6، +8، +10، +12)، لذا 30 + 12 = 42.',
    imageUrl: '',
    timeLimit: 25,
    points: 150,
  },
  {
    id: 'q_puz_2',
    category: 'puzzles',
    text: 'شيء كلما أخذت منه كبر، وكلما أضفت إليه صغر، فما هو؟',
    options: ['الظل', 'الحفرة', 'العمر', 'البحر'],
    correctIndex: 1,
    explanation: 'الحفرة كلما أخذت من ترابها كبرت واتسعت، وكلما أضفت إليها التراب صغرت.',
    imageUrl: '',
    timeLimit: 20,
    points: 120,
  },
  {
    id: 'q_rel_1',
    category: 'religion',
    text: 'كم عدد سور القرآن الكريم؟',
    options: ['112 سورة', '114 سورة', '116 سورة', '120 سورة'],
    correctIndex: 1,
    explanation: 'يتكون القرآن الكريم من 114 سورة تبدأ بسورة الفاتحة وتنتهي بسورة الناس.',
    imageUrl: '',
    timeLimit: 15,
    points: 100,
  },
  {
    id: 'q_rel_2',
    category: 'religion',
    text: 'ما هي أطول سورة في القرآن الكريم؟',
    options: ['سورة آل عمران', 'سورة النساء', 'سورة البقرة', 'سورة الأعراف'],
    correctIndex: 2,
    explanation: 'سورة البقرة هي أطول سورة في القرآن الكريم وعدد آياتها 286 آية.',
    imageUrl: '',
    timeLimit: 15,
    points: 100,
  },
];

const vault = new Map<string, ServerQuestion>();
for (const q of INITIAL_QUESTIONS) {
  vault.set(q.id, q);
}

export function upsertQuestionInVault(q: ServerQuestion) {
  vault.set(q.id, q);
}

export function removeQuestionFromVault(id: string) {
  vault.delete(id);
}

export function getQuestionFromVault(id: string): ServerQuestion | undefined {
  return vault.get(id);
}

export function getPublicQuestions(category?: string): PublicQuestion[] {
  const list: PublicQuestion[] = [];
  for (const q of vault.values()) {
    if (!category || category === 'mixed' || q.category === category) {
      list.push({
        id: q.id,
        category: q.category,
        text: q.text,
        options: q.options,
        imageUrl: q.imageUrl,
        timeLimit: q.timeLimit,
        points: q.points,
      });
    }
  }
  return list;
}

export function getQuestionsForCompetition(questionIds: string[], category?: string): ServerQuestion[] {
  const resolved: ServerQuestion[] = [];
  for (const id of questionIds) {
    const found = vault.get(id);
    if (found) resolved.push(found);
  }
  if (resolved.length > 0) return resolved;

  const fallback: ServerQuestion[] = [];
  for (const q of vault.values()) {
    if (!category || category === 'mixed' || q.category === category) {
      fallback.push(q);
    }
    if (fallback.length >= 6) break;
  }
  return fallback.length > 0 ? fallback : INITIAL_QUESTIONS.slice(0, 6);
}
