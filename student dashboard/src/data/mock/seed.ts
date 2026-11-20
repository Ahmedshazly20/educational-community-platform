import type {
  Administration,
  Course,
  Governorate,
  ItemProgress,
  Lesson,
  LessonItem,
  NotificationRow,
  PaymentRequest,
  Plan,
  Profile,
  Stage,
  Subscription,
  Term,
  Track,
  YearEndReport,
} from '../client';

export interface MockQuickQuestionInternal {
  id: string;
  item_id: string;
  prompt: string;
  sort_order: number;
  explanation: string | null;
  options: Array<{
    id: string;
    question_id: string;
    text: string;
    sort_order: number;
    is_correct: boolean;
  }>;
}

export interface MockExamDefinition {
  id: string;
  title: string;
  course_id: string;
  term_id: string;
  track_id: string;
  duration_minutes: number;
  late_entry_minutes: number;
  disconnect_grace_seconds: number;
  results_approved: boolean;
  sessions: Array<{
    id: string;
    name: string;
    governorate_id: string;
    starts_at_offset_ms: number;
    ends_at_offset_ms: number;
  }>;
  questions: Array<{
    id: string;
    type: 'mcq' | 'essay';
    prompt_html: string;
    points: number;
    correct_option_id?: string;
    options: Array<{ id: string; text_html: string }>;
  }>;
}

export interface MockStudentSeed {
  id: string;
  label: string;
  password: string;
  device_id: string;
  profile: Profile;
}

export const MOCK_GOVERNORATES: Governorate[] = [
  { id: 'gov-cairo', name_ar: 'القاهرة', is_active: true },
  { id: 'gov-giza', name_ar: 'الجيزة', is_active: true },
  { id: 'gov-alex', name_ar: 'الإسكندرية', is_active: true },
  { id: 'gov-dakahlia', name_ar: 'الدقهلية', is_active: true },
  { id: 'gov-sharqia', name_ar: 'الشرقية', is_active: true },
  { id: 'gov-qalyubia', name_ar: 'القليوبية', is_active: true },
  { id: 'gov-gharbia', name_ar: 'الغربية', is_active: true },
  { id: 'gov-monufia', name_ar: 'المنوفية', is_active: true },
  { id: 'gov-beheira', name_ar: 'البحيرة', is_active: true },
  { id: 'gov-kafr', name_ar: 'كفر الشيخ', is_active: true },
  { id: 'gov-damietta', name_ar: 'دمياط', is_active: true },
  { id: 'gov-portsaid', name_ar: 'بورسعيد', is_active: true },
  { id: 'gov-ismailia', name_ar: 'الإسماعيلية', is_active: true },
  { id: 'gov-suez', name_ar: 'السويس', is_active: true },
  { id: 'gov-fayoum', name_ar: 'الفيوم', is_active: true },
  { id: 'gov-benisuef', name_ar: 'بني سويف', is_active: true },
  { id: 'gov-minya', name_ar: 'المنيا', is_active: true },
  { id: 'gov-asyut', name_ar: 'أسيوط', is_active: true },
  { id: 'gov-sohag', name_ar: 'سوهاج', is_active: true },
  { id: 'gov-qena', name_ar: 'قنا', is_active: true },
  { id: 'gov-luxor', name_ar: 'الأقصر', is_active: true },
  { id: 'gov-aswan', name_ar: 'أسوان', is_active: true },
  { id: 'gov-redsea', name_ar: 'البحر الأحمر', is_active: true },
  { id: 'gov-newvalley', name_ar: 'الوادي الجديد', is_active: true },
  { id: 'gov-matrouh', name_ar: 'مطروح', is_active: true },
  { id: 'gov-nsinai', name_ar: 'شمال سيناء', is_active: true },
  { id: 'gov-ssinai', name_ar: 'جنوب سيناء', is_active: true },
];

export const MOCK_ADMINISTRATIONS: Administration[] = [
  { id: 'adm-dokki', governorate_id: 'gov-giza', name_ar: 'إدارة الدقي التعليمية', is_active: true },
  { id: 'adm-agouza', governorate_id: 'gov-giza', name_ar: 'إدارة العجوزة التعليمية', is_active: true },
  { id: 'adm-omrania', governorate_id: 'gov-giza', name_ar: 'إدارة العمرانية التعليمية', is_active: true },
  { id: 'adm-nasr', governorate_id: 'gov-cairo', name_ar: 'إدارة شرق مدينة نصر', is_active: true },
  { id: 'adm-heliopolis', governorate_id: 'gov-cairo', name_ar: 'إدارة مصر الجديدة', is_active: true },
  { id: 'adm-maadi', governorate_id: 'gov-cairo', name_ar: 'إدارة المعادي التعليمية', is_active: true },
  { id: 'adm-montaza', governorate_id: 'gov-alex', name_ar: 'إدارة المنتزه التعليمية', is_active: true },
  { id: 'adm-east-alex', governorate_id: 'gov-alex', name_ar: 'إدارة شرق الإسكندرية', is_active: true },
  { id: 'adm-mansoura', governorate_id: 'gov-dakahlia', name_ar: 'إدارة غرب المنصورة', is_active: true },
  { id: 'adm-inactive', governorate_id: 'gov-giza', name_ar: 'إدارة ملغاة', is_active: false },
];

export const MOCK_STAGES: Stage[] = [
  { id: 'stage-3sec', name_ar: 'الصف الثالث الثانوي', sort_order: 1, is_active: true },
];

export const MOCK_TRACKS: Track[] = [
  { id: 'track-sci', stage_id: 'stage-3sec', name_ar: 'علمي علوم', sort_order: 1, is_active: true },
  { id: 'track-arts', stage_id: 'stage-3sec', name_ar: 'أدبي', sort_order: 2, is_active: true },
  { id: 'track-inactive', stage_id: 'stage-3sec', name_ar: 'شعبة غير مفعلة', sort_order: 3, is_active: false },
];

export const MOCK_COURSES: Course[] = [
  { id: 'course-phys', name_ar: 'الفيزياء', icon_key: 'atom', is_active: true },
  { id: 'course-chem', name_ar: 'الكيمياء', icon_key: 'flask', is_active: true },
  { id: 'course-arab', name_ar: 'اللغة العربية', icon_key: 'book', is_active: true },
  { id: 'course-hist', name_ar: 'التاريخ', icon_key: 'scroll', is_active: true },
  { id: 'course-archived', name_ar: 'مادة متوقفة', icon_key: 'book', is_active: false },
];

export const MOCK_TRACK_COURSES = [
  { id: 'tc-1', track_id: 'track-sci', course_id: 'course-phys', sort_order: 1 },
  { id: 'tc-2', track_id: 'track-sci', course_id: 'course-chem', sort_order: 2 },
  { id: 'tc-3', track_id: 'track-sci', course_id: 'course-arab', sort_order: 3 },
  { id: 'tc-4', track_id: 'track-sci', course_id: 'course-archived', sort_order: 4 },
  { id: 'tc-5', track_id: 'track-arts', course_id: 'course-arab', sort_order: 1 },
  { id: 'tc-6', track_id: 'track-arts', course_id: 'course-hist', sort_order: 2 },
];

export function createSeedTerms(baseNowMs: number): Term[] {
  return [
    {
      id: 'term-1',
      name_ar: 'الترم الأول',
      sort_order: 1,
      access_ends_at: new Date(baseNowMs + 120 * 86_400_000).toISOString(),
      is_active: true,
    },
    {
      id: 'term-2',
      name_ar: 'الترم الثاني',
      sort_order: 2,
      access_ends_at: new Date(baseNowMs + 240 * 86_400_000).toISOString(),
      is_active: true,
    },
  ];
}

export const MOCK_PLANS: Plan[] = [
  { id: 'plan-sci-t1', track_id: 'track-sci', term_id: 'term-1', price_egp: 300, is_active: true },
  { id: 'plan-arts-t1', track_id: 'track-arts', term_id: 'term-1', price_egp: 280, is_active: true },
  // Term 2 deliberately has no plan yet for science so E2 ("السعر غير متاح بعد") is clearly demonstrable
];

export const MOCK_LESSONS: Lesson[] = [
  {
    id: 'lesson-phys-1',
    course_id: 'course-phys',
    term_id: 'term-1',
    title: 'التيار الكهربائي وقانون أوم',
    summary: 'مفهوم شدة التيار وفرق الجهد والمقاومة النوعية مع تدريبات سريعة.',
    sort_order: 1,
    status: 'published',
  },
  {
    id: 'lesson-phys-2',
    course_id: 'course-phys',
    term_id: 'term-1',
    title: 'قانونا كيرشوف وتحليل الدوائر',
    summary: 'تطبيق حفظ الشحنة وحفظ الطاقة في الدوائر الكهربائية المعقدة.',
    sort_order: 2,
    status: 'published',
  },
  {
    id: 'lesson-phys-draft',
    course_id: 'course-phys',
    term_id: 'term-1',
    title: 'درس مسودة غير منشور',
    summary: 'لا يجب أن يظهر للطلاب نهائيًا.',
    sort_order: 3,
    status: 'draft',
  },
  {
    id: 'lesson-chem-1',
    course_id: 'course-chem',
    term_id: 'term-1',
    title: 'العناصر الانتقالية وخصائصها العامة',
    summary: 'التركيب الإلكتروني للسلسلة الانتقالية الأولى وحالات التأكسد.',
    sort_order: 1,
    status: 'published',
  },
  {
    id: 'lesson-arab-1',
    course_id: 'course-arab',
    term_id: 'term-1',
    title: 'الوحدة الأولى: النطق والإملاء (همزتا القطع والوصل)',
    summary: 'القواعد الأساسية لكتابة الهمزة في أول الكلمة ووسطها.',
    sort_order: 1,
    status: 'published',
  },
  {
    id: 'lesson-hist-1',
    course_id: 'course-hist',
    term_id: 'term-1',
    title: 'الحملة الفرنسية على مصر والشام',
    summary: 'أحوال المجتمع المصري قبل الحملة ومقاومة المصريين.',
    sort_order: 1,
    status: 'published',
  },
];

export const MOCK_LESSON_ITEMS: LessonItem[] = [
  {
    id: 'item-phys-1-article',
    lesson_id: 'lesson-phys-1',
    item_type: 'article',
    title: 'الشرح النظري: شدة التيار والمقاومة',
    sort_order: 1,
    body_html: `
      <h2>أولًا: شدة التيار الكهربائي</h2>
      <p>يُعرّف التيار الكهربائي بأنه فيض من الشحنات الكهربائية يسري خلال موصل. تُقاس شدة التيار بوحدة الأمبير، وتحسب بالعلاقة <bdi dir="ltr">I = Q / t</bdi>.</p>
      <h3>ثانيًا: قانون أوم</h3>
      <p>تتناسب شدة التيار المار في موصل تناسبًا طرديًا مع فرق الجهد بين طرفيه عند ثبوت درجة الحرارة: <bdi dir="ltr">V = I × R</bdi>.</p>
      <table>
        <thead><tr><th>الكمية الفيزيائية</th><th>الرمز</th><th>وحدة القياس</th></tr></thead>
        <tbody>
          <tr><td>شدة التيار</td><td><bdi dir="ltr">I</bdi></td><td>الأمبير (A)</td></tr>
          <tr><td>فرق الجهد</td><td><bdi dir="ltr">V</bdi></td><td>الفولت (V)</td></tr>
          <tr><td>المقاومة الكهربائية</td><td><bdi dir="ltr">R</bdi></td><td>الأوم (Ω)</td></tr>
        </tbody>
      </table>
      <blockquote>تذكر: المقاومة النوعية خاصية فيزيائية للمادة لا تتوقف إلا على نوع المادة ودرجة الحرارة.</blockquote>
      <p>راجع <a href="https://phet.colorado.edu" target="_blank">محاكاة الدوائر الكهربائية</a> للمزيد من التصور البصري.</p>
    `,
    link_url: null,
    link_kind: null,
    android_only: false,
  },
  {
    id: 'item-phys-1-doc',
    lesson_id: 'lesson-phys-1',
    item_type: 'link',
    title: 'ملخص قوانين الفصل الأول (مستند)',
    sort_order: 2,
    body_html: null,
    link_url: 'https://docs.google.com/document/d/example-physics-sheet',
    link_kind: 'document',
    android_only: false,
  },
  {
    id: 'item-phys-1-video',
    lesson_id: 'lesson-phys-1',
    item_type: 'link',
    title: 'شرح مصور: مسائل المقاومة المكافئة',
    sort_order: 3,
    body_html: null,
    link_url: 'https://secret-video-cdn.example.com/private/phys-lesson-1.mp4',
    link_kind: 'video',
    android_only: true,
  },
  {
    id: 'item-phys-1-qq',
    lesson_id: 'lesson-phys-1',
    item_type: 'quick_questions',
    title: 'اختبر فهمك: قانون أوم',
    sort_order: 4,
    body_html: null,
    link_url: null,
    link_kind: null,
    android_only: false,
  },
  {
    id: 'item-phys-2-article',
    lesson_id: 'lesson-phys-2',
    item_type: 'article',
    title: 'مقدمة في قانون كيرشوف الأول',
    sort_order: 1,
    body_html:
      '<h2>قانون كيرشوف الأول (حفظ الشحنة)</h2><p>مجموع التيارات الداخلة عند أي نقطة تفرع في دائرة مغلقة يساوي مجموع التيارات الخارجة منها: <bdi dir="ltr">Σ I_in = Σ I_out</bdi>.</p>',
    link_url: null,
    link_kind: null,
    android_only: false,
  },
  {
    id: 'item-chem-1-article',
    lesson_id: 'lesson-chem-1',
    item_type: 'article',
    title: 'مقدمة العناصر الانتقالية',
    sort_order: 1,
    body_html:
      '<h2>السلسلة الانتقالية الأولى</h2><p>تشمل العناصر من السكانديوم (<bdi dir="ltr">Sc 21</bdi>) حتى الخارصين (<bdi dir="ltr">Zn 30</bdi>)، ويتتابع فيها امتلاء المستوى الفرعي <bdi dir="ltr">3d</bdi>.</p>',
    link_url: null,
    link_kind: null,
    android_only: false,
  },
  {
    id: 'item-arab-1-article',
    lesson_id: 'lesson-arab-1',
    item_type: 'article',
    title: 'همزة القطع وألف الوصل',
    sort_order: 1,
    body_html:
      '<h2>مواضع همزة القطع</h2><p>تُكتب الهمزة وتُنطق في جميع الحروف عدا (الـ) التعريفية، وفي ماضي الثلاثي ومصدره، وماضي الرباعي وأمره ومصدره.</p>',
    link_url: null,
    link_kind: null,
    android_only: false,
  },
  {
    id: 'item-hist-1-article',
    lesson_id: 'lesson-hist-1',
    item_type: 'article',
    title: 'محاولات فرنسا للاستيلاء على مصر',
    sort_order: 1,
    body_html:
      '<h2>السياق التاريخي للحملة</h2><p>تعددت المحاولات الفرنسية في العصر الحديث منذ عهد الملك لويس الرابع عشر وصولًا إلى حملة نابليون بونابرت عام 1798.</p>',
    link_url: null,
    link_kind: null,
    android_only: false,
  },
];

export const MOCK_QUICK_QUESTIONS: MockQuickQuestionInternal[] = [
  {
    id: 'qq-1',
    item_id: 'item-phys-1-qq',
    prompt: 'إذا زادت مساحة مقطع سلك معدني إلى الضعف مع ثبوت الطول ودرجة الحرارة، فإن مقاومته الكهربائية:',
    sort_order: 1,
    explanation: 'لأن المقاومة تتناسب عكسيًا مع مساحة المقطع (R = ρe · L / A)، فمضاعفة المساحة تقلل المقاومة إلى النصف.',
    options: [
      { id: 'qq-1-o1', question_id: 'qq-1', text: 'تزداد للضعف', sort_order: 1, is_correct: false },
      { id: 'qq-1-o2', question_id: 'qq-1', text: 'تقل إلى النصف', sort_order: 2, is_correct: true },
      { id: 'qq-1-o3', question_id: 'qq-1', text: 'تظل ثابتة', sort_order: 3, is_correct: false },
      { id: 'qq-1-o4', question_id: 'qq-1', text: 'تزداد لأربعة أمثالها', sort_order: 4, is_correct: false },
    ],
  },
  {
    id: 'qq-2',
    item_id: 'item-phys-1-qq',
    prompt: 'ما وحدة قياس شدة التيار الكهربائي المكافئة لـ كولوم/ثانية؟',
    sort_order: 2,
    explanation: 'الأمبير يكافئ مرور شحنة مقدارها 1 كولوم خلال مقطع موصل في زمن قدره 1 ثانية.',
    options: [
      { id: 'qq-2-o1', question_id: 'qq-2', text: 'الفولت', sort_order: 1, is_correct: false },
      { id: 'qq-2-o2', question_id: 'qq-2', text: 'الأوم', sort_order: 2, is_correct: false },
      { id: 'qq-2-o3', question_id: 'qq-2', text: 'الأمبير', sort_order: 3, is_correct: true },
    ],
  },
];

export const MOCK_EXAM_DEFS: MockExamDefinition[] = [
  {
    id: 'exam-phys-mid',
    title: 'امتحان الفيزياء المركزي — الفصل الأول',
    course_id: 'course-phys',
    term_id: 'term-1',
    track_id: 'track-sci',
    duration_minutes: 45,
    late_entry_minutes: 30,
    disconnect_grace_seconds: 300,
    results_approved: false,
    sessions: [
      {
        id: 'sess-giza',
        name: 'جلسة الجيزة — متاحة الآن',
        governorate_id: 'gov-giza',
        starts_at_offset_ms: -5 * 60_000,
        ends_at_offset_ms: 40 * 60_000,
      },
      {
        id: 'sess-cairo',
        name: 'جلسة القاهرة — المسائية',
        governorate_id: 'gov-cairo',
        starts_at_offset_ms: 2 * 3600_000,
        ends_at_offset_ms: 3 * 3600_000,
      },
    ],
    questions: [
      {
        id: 'eq-1',
        type: 'mcq',
        prompt_html: '<p>مرّ تيار شدته <bdi dir="ltr">2 A</bdi> في موصل لمدة دقيقتين، فإن كمية الشحنة الكهربائية المارة تساوي:</p>',
        points: 3,
        correct_option_id: 'eq-1-b',
        options: [
          { id: 'eq-1-a', text_html: '<bdi dir="ltr">4 C</bdi>' },
          { id: 'eq-1-b', text_html: '<bdi dir="ltr">240 C</bdi>' },
          { id: 'eq-1-c', text_html: '<bdi dir="ltr">120 C</bdi>' },
          { id: 'eq-1-d', text_html: '<bdi dir="ltr">60 C</bdi>' },
        ],
      },
      {
        id: 'eq-2',
        type: 'mcq',
        prompt_html: '<p>تُقاس المقاومة النوعية لمادة موصل بوحدة:</p>',
        points: 2,
        correct_option_id: 'eq-2-a',
        options: [
          { id: 'eq-2-a', text_html: 'أوم . متر (<bdi dir="ltr">Ω·m</bdi>)' },
          { id: 'eq-2-b', text_html: 'أوم / متر (<bdi dir="ltr">Ω/m</bdi>)' },
          { id: 'eq-2-c', text_html: 'فولت . أمبير (<bdi dir="ltr">V·A</bdi>)' },
        ],
      },
      {
        id: 'eq-3',
        type: 'essay',
        prompt_html:
          '<p>اشرح باختصار سبب ارتفاع درجة حرارة موصل معدني عند زيادة شدة التيار المار فيه، موضحًا أثر ذلك على مقاومته الكهربائية.</p>',
        points: 5,
        options: [],
      },
    ],
  },
];

export function createSeedStudents(baseNowMs: number): MockStudentSeed[] {
  const days = (d: number) => new Date(baseNowMs + d * 86_400_000).toISOString();
  return [
    {
      id: 'student-s1',
      label: 'سلمى (الجيزة · علمي علوم · تجربة مجانية)',
      password: 'Password123',
      device_id: 'dev-s1',
      profile: {
        id: 'student-s1',
        phone: '01011111111',
        full_name: 'سلمى أحمد محمود',
        governorate_id: 'gov-giza',
        administration_id: 'adm-dokki',
        track_id: 'track-sci',
        guardian_phone: '01099999991',
        trial_ends_at: days(25),
        is_blocked: false,
        created_at: days(-5),
      },
    },
    {
      id: 'student-s2',
      label: 'عمر (الجيزة · علمي علوم · تجربة مجانية)',
      password: 'Password123',
      device_id: 'dev-s2',
      profile: {
        id: 'student-s2',
        phone: '01022222222',
        full_name: 'عمر طارق حسن',
        governorate_id: 'gov-giza',
        administration_id: 'adm-agouza',
        track_id: 'track-sci',
        guardian_phone: null,
        trial_ends_at: days(20),
        is_blocked: false,
        created_at: days(-10),
      },
    },
    {
      id: 'student-s3',
      label: 'ندى (القاهرة · علمي علوم · تجربة مجانية)',
      password: 'Password123',
      device_id: 'dev-s3',
      profile: {
        id: 'student-s3',
        phone: '01033333333',
        full_name: 'ندى محمد علي',
        governorate_id: 'gov-cairo',
        administration_id: 'adm-nasr',
        track_id: 'track-sci',
        guardian_phone: null,
        trial_ends_at: days(18),
        is_blocked: false,
        created_at: days(-12),
      },
    },
    {
      id: 'student-s4',
      label: 'يوسف (الجيزة · أدبي · تجربة مجانية)',
      password: 'Password123',
      device_id: 'dev-s4',
      profile: {
        id: 'student-s4',
        phone: '01044444444',
        full_name: 'يوسف خالد إبراهيم',
        governorate_id: 'gov-giza',
        administration_id: 'adm-dokki',
        track_id: 'track-arts',
        guardian_phone: null,
        trial_ends_at: days(15),
        is_blocked: false,
        created_at: days(-15),
      },
    },
    {
      id: 'student-s5',
      label: 'مريم (الجيزة · علمي علوم · تجربة منتهية)',
      password: 'Password123',
      device_id: 'dev-s5',
      profile: {
        id: 'student-s5',
        phone: '01055555555',
        full_name: 'مريم مصطفى كامل',
        governorate_id: 'gov-giza',
        administration_id: 'adm-dokki',
        track_id: 'track-sci',
        guardian_phone: null,
        trial_ends_at: days(-3),
        is_blocked: false,
        created_at: days(-33),
      },
    },
    {
      id: 'student-s6',
      label: 'كريم (حساب موقوف)',
      password: 'Password123',
      device_id: 'dev-s6',
      profile: {
        id: 'student-s6',
        phone: '01066666666',
        full_name: 'كريم سامي عادل',
        governorate_id: 'gov-giza',
        administration_id: 'adm-dokki',
        track_id: 'track-sci',
        guardian_phone: null,
        trial_ends_at: days(10),
        is_blocked: true,
        created_at: days(-20),
      },
    },
    {
      id: 'student-s7',
      label: 'حبيبة (مشتركة في الترم الأول فقط)',
      password: 'Password123',
      device_id: 'dev-s7',
      profile: {
        id: 'student-s7',
        phone: '01077777777',
        full_name: 'حبيبة هشام فؤاد',
        governorate_id: 'gov-giza',
        administration_id: 'adm-dokki',
        track_id: 'track-sci',
        guardian_phone: null,
        trial_ends_at: days(-5),
        is_blocked: false,
        created_at: days(-35),
      },
    },
  ];
}

export function createSeedSubscriptions(baseNowMs: number): Subscription[] {
  return [
    {
      id: 'sub-s7-t1',
      student_id: 'student-s7',
      track_id: 'track-sci',
      term_id: 'term-1',
      status: 'active',
      starts_at: new Date(baseNowMs - 10 * 86_400_000).toISOString(),
      ends_at: new Date(baseNowMs + 90 * 86_400_000).toISOString(),
      created_at: new Date(baseNowMs - 10 * 86_400_000).toISOString(),
    },
  ];
}

export function createSeedProgress(baseNowMs: number): ItemProgress[] {
  return [
    {
      id: 'prog-1',
      student_id: 'student-s1',
      item_id: 'item-phys-1-article',
      status: 'opened',
      opened_at: new Date(baseNowMs - 3600_000).toISOString(),
      completed_at: null,
    },
  ];
}

export function createSeedNotifications(baseNowMs: number): NotificationRow[] {
  return [
    {
      id: 'notif-1',
      student_id: 'student-s1',
      kind: 'announcement',
      title: 'مرحبًا بك في مجتمع ثانوية عامة',
      body: 'تم فتح دروس الترم الأول لشعبة علمي علوم وجلسة امتحان الفيزياء لمحافظة الجيزة.',
      data: { route: '/app/exams' },
      read_at: null,
      created_at: new Date(baseNowMs - 7200_000).toISOString(),
    },
    {
      id: 'notif-2',
      student_id: 'student-s1',
      kind: 'announcement',
      title: 'جدول مراجعة الفصل الأول',
      body: 'يمكنك حل الأسئلة السريعة بعد كل درس للتأكد من استيعاب القوانين.',
      data: null,
      read_at: new Date(baseNowMs - 3600_000).toISOString(),
      created_at: new Date(baseNowMs - 86_400_000).toISOString(),
    },
  ];
}

export function createSeedPaymentRequests(baseNowMs: number): PaymentRequest[] {
  return [
    {
      id: 'pay-s7-approved',
      student_id: 'student-s7',
      track_id: 'track-sci',
      term_id: 'term-1',
      plan_id: 'plan-sci-t1',
      amount_egp: 300,
      sender_phone: '01077777777',
      proof_path: null,
      status: 'approved',
      reject_reason: null,
      created_at: new Date(baseNowMs - 11 * 86_400_000).toISOString(),
      reviewed_at: new Date(baseNowMs - 10 * 86_400_000).toISOString(),
    },
  ];
}

export const MOCK_YEAR_END_REPORTS: YearEndReport[] = [];
