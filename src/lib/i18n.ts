import type { EducationStage } from './validation';

export type Language = 'ar' | 'en';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'done';
export type TaskFilter = 'all' | 'todo' | 'done';
export type PriorityFilter = 'all' | TaskPriority;
export type WorkspaceTab = 'tasks' | 'schedule' | 'exams' | 'timer';

const STORAGE_LANG_KEY = 'manhaji_lang';

export function getInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'en' || saved === 'ar') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
  return 'ar';
}

export function persistLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(STORAGE_LANG_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
}

export function applyDocumentLanguage(lang: Language): void {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export function formatDisplayDate(isoDate: string, lang: Language): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-JO' : 'en-GB', {
    month: 'short',
    day: 'numeric',
  }).format(dateObj);
}

export function formatTodayHeader(lang: Language): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-JO' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntil(isoDate: string): number | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function formatRemainingTime(ms: number, lang: Language): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (lang === 'ar') {
    if (hours === 0) return `${minutes} د`;
    return `${hours} س ${minutes} د`;
  }
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

export function getStageSubjects(stage: EducationStage | '', lang: Language): string[] {
  const arMap: Record<EducationStage, string[]> = {
    primary: ['اللغة العربية', 'الرياضيات', 'العلوم', 'اللغة الإنجليزية', 'التربية الإسلامية', 'الاجتماعيات'],
    middle: ['الرياضيات', 'العلوم', 'اللغة العربية', 'اللغة الإنجليزية', 'الحاسوب', 'التربية الوطنية'],
    secondary: ['الرياضيات', 'الفيزياء', 'الكيمياء', 'الأحياء', 'اللغة الإنجليزية', 'تاريخ الأردن', 'اللغة العربية', 'التربية الإسلامية'],
    university: ['تفاضل وتكامل', 'برمجة', 'فيزياء عامة', 'إدارة أعمال', 'اللغة الإنجليزية', 'مهارات بحث'],
  };
  const enMap: Record<EducationStage, string[]> = {
    primary: ['Arabic', 'Mathematics', 'Science', 'English', 'Islamic Studies', 'Social Studies'],
    middle: ['Mathematics', 'Science', 'Arabic', 'English', 'Computer Skills', 'National Education'],
    secondary: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Jordan History', 'Arabic', 'Islamic Studies'],
    university: ['Calculus', 'Programming', 'General Physics', 'Business Admin', 'English', 'Research Skills'],
  };

  if (stage === '') {
    return lang === 'ar'
      ? ['الرياضيات', 'الفيزياء', 'اللغة الإنجليزية', 'اللغة العربية', 'الكيمياء', 'الحاسوب']
      : ['Mathematics', 'Physics', 'English', 'Arabic', 'Chemistry', 'Computer Science'];
  }
  return lang === 'ar' ? arMap[stage] : enMap[stage];
}

export function formatCountdownLabel(days: number | null, lang: Language): string {
  if (days === null) return '';
  if (lang === 'ar') {
    if (days < 0) return days === -1 ? 'مضى يوم واحد' : `مضى ${Math.abs(days)} يوم`;
    if (days === 0) return 'اليوم';
    if (days === 1) return 'غداً';
    if (days === 2) return 'بعد يومين';
    if (days <= 10) return `متبقٍ ${days} أيام`;
    return `متبقٍ ${days} يوماً`;
  }
  if (days < 0) return `${Math.abs(days)}d ago`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

export interface TranslationCopy {
  brand: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  signInGoogle: string;
  continueAsGuest: string;
  signingIn: string;
  guestHint: string;
  privacyNote: string;
  heroImageAlt: string;
  pillarOneTitle: string;
  pillarOneBody: string;
  pillarTwoTitle: string;
  pillarTwoBody: string;
  pillarThreeTitle: string;
  pillarThreeBody: string;

  // Guest banner & linking
  guestBadge: string;
  guestBannerPrefix: string;
  guestBannerRemaining: string;
  linkGoogleBtn: string;
  linkingGoogle: string;
  toastGuestLinked: string;
  toastGuestExpired: string;
  exitGuest: string;

  // Stage picker
  stagePickerTitle: string;
  stagePickerSubtitle: string;
  stageSaveBtn: string;
  stageSaving: string;
  stageChangeLabel: string;
  stageNames: Record<EducationStage, string>;
  stageDescriptions: Record<EducationStage, string>;
  toastStageUpdated: string;

  // Workspace nav tabs
  tabTasks: string;
  tabSchedule: string;
  tabExams: string;
  tabTimer: string;

  // Header & Tasks
  welcomePrefix: string;
  tasksHeading: string;
  tasksSubheading: string;
  newTask: string;
  signOut: string;
  statTotal: string;
  statPending: string;
  statCompleted: string;
  statDueToday: string;
  completionRateLabel: string;
  searchPlaceholder: string;
  filterAll: string;
  filterTodo: string;
  filterDone: string;
  priorityAll: string;
  priorityLow: string;
  priorityMedium: string;
  priorityHigh: string;
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  noResultsTitle: string;
  noResultsBody: string;
  clearFilters: string;
  markComplete: string;
  markPending: string;
  editTask: string;
  deleteTask: string;
  dueLabel: string;
  overdueLabel: string;
  todayLabel: string;
  modalCreateTitle: string;
  modalEditTitle: string;
  fieldTitle: string;
  fieldTitlePlaceholder: string;
  fieldSubject: string;
  fieldSubjectPlaceholder: string;
  fieldDueDate: string;
  fieldPriority: string;
  fieldNotes: string;
  fieldNotesPlaceholder: string;
  saveTask: string;
  savingTask: string;
  createTaskBtn: string;
  cancel: string;
  close: string;
  deleteConfirmTitle: string;
  deleteConfirmBody: string;
  confirmDelete: string;
  deleting: string;
  toastCreated: string;
  toastUpdated: string;
  toastCompleted: string;
  toastReopened: string;
  toastDeleted: string;
  toastRestored: string;
  undo: string;

  // Weekly Schedule
  scheduleHeading: string;
  scheduleSubheading: string;
  addSession: string;
  editSession: string;
  deleteSession: string;
  dayNames: string[];
  dayNamesShort: string[];
  fieldDay: string;
  fieldStartTime: string;
  fieldEndTime: string;
  fieldSessionTitlePlaceholder: string;
  sessionModalCreate: string;
  sessionModalEdit: string;
  scheduleEmptyDay: string;
  scheduleEmptyAll: string;
  scheduleEmptyAllBody: string;
  deleteSessionConfirmTitle: string;
  deleteSessionConfirmBody: string;
  toastSessionCreated: string;
  toastSessionUpdated: string;
  toastSessionDeleted: string;
  sessionsCountSuffix: string;

  // Exams
  examsHeading: string;
  examsSubheading: string;
  addExam: string;
  editExam: string;
  deleteExam: string;
  examModalCreate: string;
  examModalEdit: string;
  fieldExamTitle: string;
  fieldExamTitlePlaceholder: string;
  fieldExamDate: string;
  fieldExamTime: string;
  fieldLocation: string;
  fieldLocationPlaceholder: string;
  upcomingExamsAlert: string;
  examsEmptyTitle: string;
  examsEmptyBody: string;
  upcomingSectionLabel: string;
  pastSectionLabel: string;
  deleteExamConfirmTitle: string;
  deleteExamConfirmBody: string;
  toastExamCreated: string;
  toastExamUpdated: string;
  toastExamDeleted: string;

  // Study Timer
  timerHeading: string;
  timerSubheading: string;
  timerModeFocus: string;
  timerModeShortBreak: string;
  timerModeLongBreak: string;
  timerStart: string;
  timerPause: string;
  timerReset: string;
  timerDurationLabel: string;
  timerMinutesUnit: string;
  timerLinkedTaskLabel: string;
  timerNoLinkedTask: string;
  timerMarkLinkedDone: string;
  timerSessionsToday: string;
  timerFocusMinutesToday: string;
  timerSoundOn: string;
  timerSoundOff: string;
  toastTimerFocusDone: string;
  toastTimerBreakDone: string;

  // Errors & status
  errorTitleRequired: string;
  errorTitleTooLong: string;
  errorSubjectTooLong: string;
  errorNotesTooLong: string;
  errorInvalidDate: string;
  errorSessionTitleRequired: string;
  errorInvalidDay: string;
  errorInvalidTimeRange: string;
  errorEndBeforeStart: string;
  errorExamTitleRequired: string;
  errorExamDateRequired: string;
  errorLocationTooLong: string;
  errorAuthPopupBlocked: string;
  errorAuthCancelled: string;
  errorAuthGeneric: string;
  errorSaveFailed: string;
  errorLoadFailed: string;
  errorOffline: string;
  errorRateLimit: string;
  offlineBanner: string;
  syncingBanner: string;
  toastBackOnline: string;
  toastDuplicateSkipped: string;
  trashButtonLabel: string;
  trashModalTitle: string;
  trashModalSubtitle: string;
  trashEmptyTitle: string;
  trashEmptyBody: string;
  trashTypeTask: string;
  trashTypeSession: string;
  trashTypeExam: string;
  restoreItem: string;
  deletePermanently: string;
  confirmPermanentDelete: string;
  toastItemPermanentDeleted: string;
  errorUnexpectedTitle: string;
  errorUnexpectedBody: string;
  reloadPage: string;
  footerCopyright: string;
  loadingSession: string;
  clearSearch: string;

  // Phase 5: Privacy Policy
  privacyLink: string;
  privacyTitle: string;
  privacyUpdated: string;
  privacyIntro: string;
  privacySections: Array<{ title: string; body: string }>;

  // Phase 5: Account & Data Deletion
  deleteAccountBtn: string;
  deleteAccountGuestBtn: string;
  deleteAccountTitle: string;
  deleteAccountGuestTitle: string;
  deleteAccountWarning: string;
  deleteAccountGuestWarning: string;
  deleteAccountItems: string[];
  deleteAccountConfirmWord: string;
  deleteAccountConfirmLabel: string;
  deleteAccountAction: string;
  deletingAccount: string;
  toastAccountDeleted: string;
  toastGuestDataCleared: string;
  errorDeleteAccountCancelled: string;
  errorDeleteAccountFailed: string;

  // Phase 5: Report a Problem
  reportIssueBtn: string;
  reportTitle: string;
  reportSubtitle: string;
  reportCategoryLabel: string;
  reportCategories: Record<'bug' | 'suggestion' | 'account' | 'other', string>;
  reportPageLabel: string;
  reportPages: Record<'tasks' | 'schedule' | 'exams' | 'timer' | 'account' | 'other', string>;
  reportDescriptionLabel: string;
  reportDescriptionPlaceholder: string;
  reportIncludeDiagnostics: string;
  reportDiagnosticsHint: string;
  reportSubmitBtn: string;
  reportSubmitting: string;
  reportCopyBtn: string;
  reportGuestNotice: string;
  reportSuccessTitle: string;
  reportSuccessBody: string;
  toastReportSubmitted: string;
  toastReportCopied: string;
  errorReportTooShort: string;
  errorReportTooLong: string;
  errorReportFailed: string;

  // PWA Install
  installAppBtn: string;
  iosInstallTitle: string;
  iosInstallSubtitle: string;
  iosInstallStep1: string;
  iosInstallStep2: string;
  iosInstallStep3: string;
}

export const COPY: Record<Language, TranslationCopy> = {
  ar: {
    brand: 'منهجي',
    tagline: 'منظم وخطة الدراسة الذكي',
    heroTitle: 'نظّم يومك الدراسي بهدوء ووضوح تام',
    heroSubtitle:
      'مساحة عربية وإنجليزية مصممة للطلاب من الابتدائي حتى الجامعة، مع جدول أسبوعي، تذكير بالامتحانات، ومؤقت دراسة يرافقك من الأردن إلى كل مكان.',
    signInGoogle: 'المتابعة باستخدام Google',
    continueAsGuest: 'الدخول كضيف (حفظ 24 ساعة)',
    signingIn: 'جارٍ تسجيل الدخول...',
    guestHint: 'تستطيع تجربة كل المزايا الآن وربط حساب Google لاحقاً دون فقدان بياناتك.',
    privacyNote: 'بياناتك محفوظة في مساحتك الخاصة ولا يطلع عليها أي مستخدم آخر.',
    heroImageAlt: 'مكتب دراسي مشرق في صباح عمّان مع دفتر تخطيط وقلم أزرق وجهاز لوحي',
    pillarOneTitle: 'خطة تناسب مرحلتك',
    pillarOneBody: 'ابتدائي، إعدادي، ثانوي، أو جامعي مع مواد مقترحة تناسب مسارك الدراسي.',
    pillarTwoTitle: 'تنظيم الوقت في مكان واحد',
    pillarTwoBody: 'مهام، جدول أسبوعي، عداد للامتحانات، ومؤقت تركيز مع حساب نسبة الإنجاز.',
    pillarThreeTitle: 'حساب Google أو دخول كضيف',
    pillarThreeBody: 'ابدأ كضيف فوراً بحفظ 24 ساعة أو اربط حساب Google للمزامنة الدائمة.',

    guestBadge: 'وضع الضيف',
    guestBannerPrefix: 'بياناتك محفوظة محلياً لمدة',
    guestBannerRemaining: 'متبقية',
    linkGoogleBtn: 'ربط بحساب Google',
    linkingGoogle: 'جارٍ الربط والنقل...',
    toastGuestLinked: 'تم ربط حساب Google ونقل جميع بياناتك بنجاح.',
    toastGuestExpired: 'انتهت مدة جلسة الضيف (24 ساعة) وتم بدء مساحة نظيفة جديدة.',
    exitGuest: 'خروج',

    stagePickerTitle: 'اختر مرحلتك الدراسية',
    stagePickerSubtitle: 'سنخصّص اقتراحات المواد وتنظيم خطتك بما يناسب مرحلتك، ويمكنك تغييرها في أي وقت.',
    stageSaveBtn: 'حفظ والمتابعة',
    stageSaving: 'جارٍ الحفظ...',
    stageChangeLabel: 'المرحلة',
    stageNames: {
      primary: 'المرحلة الابتدائية',
      middle: 'المرحلة الإعدادية',
      secondary: 'المرحلة الثانوية',
      university: 'المرحلة الجامعية',
    },
    stageDescriptions: {
      primary: 'تنظيم مبسّط للواجبات اليومية والأنشطة المدرسية الأساسية.',
      middle: 'متابعة المواد الأساسية، الاختبارات القصيرة، وجدول المراجعة.',
      secondary: 'تخطيط منظم للمواد العلمية والأدبية واستعداد مركّز للامتحانات.',
      university: 'إدارة المساقات الجامعية، المشاريع، الامتحانات الفصلية، والتركيز.',
    },
    toastStageUpdated: 'تم تحديث مرحلتك الدراسية.',

    tabTasks: 'المهام',
    tabSchedule: 'الجدول الأسبوعي',
    tabExams: 'الامتحانات',
    tabTimer: 'مؤقت الدراسة',

    welcomePrefix: 'أهلاً',
    tasksHeading: 'مهامي الدراسية',
    tasksSubheading: 'تابع واجباتك وجلسات المراجعة اليومية في مكان واحد.',
    newTask: 'مهمة جديدة',
    signOut: 'تسجيل الخروج',
    statTotal: 'إجمالي المهام',
    statPending: 'قيد التنفيذ',
    statCompleted: 'مكتملة',
    statDueToday: 'مستحقة اليوم',
    completionRateLabel: 'نسبة الإنجاز',
    searchPlaceholder: 'ابحث في العنوان أو المادة أو الملاحظات...',
    filterAll: 'الكل',
    filterTodo: 'قيد التنفيذ',
    filterDone: 'مكتملة',
    priorityAll: 'كل الأولويات',
    priorityLow: 'منخفضة',
    priorityMedium: 'متوسطة',
    priorityHigh: 'عالية',
    emptyTitle: 'مساحتك الدراسية جاهزة',
    emptyBody: 'ابدأ بإضافة أول مهمة أو واجب دراسي لتنظيم وقتك بوضوح منذ اليوم.',
    emptyCta: 'إضافة أول مهمة',
    noResultsTitle: 'لا توجد نتائج مطابقة',
    noResultsBody: 'جرّب تعديل كلمات البحث أو إعادة تعيين خيارات التصفية.',
    clearFilters: 'إعادة ضبط التصفية',
    markComplete: 'تحديد كمكتملة',
    markPending: 'إعادة إلى قيد التنفيذ',
    editTask: 'تعديل المهمة',
    deleteTask: 'حذف المهمة',
    dueLabel: 'الموعد',
    overdueLabel: 'متأخرة',
    todayLabel: 'اليوم',
    modalCreateTitle: 'إضافة مهمة جديدة',
    modalEditTitle: 'تعديل المهمة',
    fieldTitle: 'عنوان المهمة',
    fieldTitlePlaceholder: 'مثال: حل تمارين الوحدة الثالثة في التفاضل',
    fieldSubject: 'المادة الدراسية',
    fieldSubjectPlaceholder: 'اختياري، مثال: الرياضيات',
    fieldDueDate: 'تاريخ الاستحقاق',
    fieldPriority: 'الأولوية',
    fieldNotes: 'ملاحظات إضافية',
    fieldNotesPlaceholder: 'أضف أرقام الصفحات أو النقاط المطلوب مراجعتها...',
    saveTask: 'حفظ التعديلات',
    savingTask: 'جارٍ الحفظ...',
    createTaskBtn: 'إضافة المهمة',
    cancel: 'إلغاء',
    close: 'إغلاق',
    deleteConfirmTitle: 'تأكيد حذف المهمة',
    deleteConfirmBody: 'سيتم نقل هذه المهمة خارج قائمتك النشطة، ويمكنك التراجع عن الحذف مباشرة بعد ذلك.',
    confirmDelete: 'حذف المهمة',
    deleting: 'جارٍ الحذف...',
    toastCreated: 'تمت إضافة المهمة بنجاح.',
    toastUpdated: 'تم حفظ التعديلات.',
    toastCompleted: 'تم إنجاز المهمة، أحسنت!',
    toastReopened: 'تمت إعادة المهمة إلى قائمة التنفيذ.',
    toastDeleted: 'تم حذف المهمة.',
    toastRestored: 'تمت استعادة المهمة.',
    undo: 'تراجع',

    scheduleHeading: 'الجدول الأسبوعي',
    scheduleSubheading: 'وزّع حصص المذاكرة والمراجعة على أيام الأسبوع بوضوح.',
    addSession: 'إضافة جلسة',
    editSession: 'تعديل الجلسة',
    deleteSession: 'حذف الجلسة',
    dayNames: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    dayNamesShort: ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
    fieldDay: 'اليوم',
    fieldStartTime: 'من الساعة',
    fieldEndTime: 'إلى الساعة',
    fieldSessionTitlePlaceholder: 'مثال: مراجعة قوانين الحركة',
    sessionModalCreate: 'إضافة جلسة دراسية',
    sessionModalEdit: 'تعديل الجلسة الدراسية',
    scheduleEmptyDay: 'لا توجد جلسات لهذا اليوم',
    scheduleEmptyAll: 'جدولك الأسبوعي فارغ حالياً',
    scheduleEmptyAllBody: 'أضف جلساتك الدراسية الثابتة لتعرف ماذا ستدرس كل يوم دون تشتت.',
    deleteSessionConfirmTitle: 'حذف الجلسة الدراسية؟',
    deleteSessionConfirmBody: 'هل تريد حذف هذه الجلسة من جدولك الأسبوعي؟',
    toastSessionCreated: 'تمت إضافة الجلسة للجدول.',
    toastSessionUpdated: 'تم تحديث الجلسة.',
    toastSessionDeleted: 'تم حذف الجلسة.',
    sessionsCountSuffix: 'جلسات',

    examsHeading: 'تذكير بالامتحانات',
    examsSubheading: 'تابع مواعيد اختباراتك مع عد تنازلي تلقائي للأيام المتبقية.',
    addExam: 'إضافة امتحان',
    editExam: 'تعديل الامتحان',
    deleteExam: 'حذف الامتحان',
    examModalCreate: 'إضافة موعد امتحان',
    examModalEdit: 'تعديل موعد الامتحان',
    fieldExamTitle: 'اسم الامتحان',
    fieldExamTitlePlaceholder: 'مثال: الامتحان النصفي في الفيزياء',
    fieldExamDate: 'تاريخ الامتحان',
    fieldExamTime: 'الوقت (اختياري)',
    fieldLocation: 'المكان أو القاعة (اختياري)',
    fieldLocationPlaceholder: 'مثال: قاعة 204',
    upcomingExamsAlert: 'لديك امتحانات قريبة خلال الأيام السبعة القادمة',
    examsEmptyTitle: 'لا توجد امتحانات مسجلة',
    examsEmptyBody: 'سجّل مواعيد اختباراتك القادمة ليذكّرك التطبيق بعدد الأيام المتبقية للاستعداد.',
    upcomingSectionLabel: 'الامتحانات القادمة',
    pastSectionLabel: 'امتحانات سابقة',
    deleteExamConfirmTitle: 'حذف موعد الامتحان؟',
    deleteExamConfirmBody: 'سيتم إزالة هذا الامتحان من قائمة التذكير الخاصة بك.',
    toastExamCreated: 'تمت إضافة الامتحان.',
    toastExamUpdated: 'تم تحديث موعد الامتحان.',
    toastExamDeleted: 'تم حذف الامتحان.',

    timerHeading: 'مؤقت الدراسة والتركيز',
    timerSubheading: 'اعمل بجلسات تركيز هادئة مع استراحات منتظمة للحفاظ على نشاطك.',
    timerModeFocus: 'تركيز',
    timerModeShortBreak: 'استراحة قصيرة',
    timerModeLongBreak: 'استراحة طويلة',
    timerStart: 'ابدأ الجلسة',
    timerPause: 'إيقاف مؤقت',
    timerReset: 'إعادة ضبط',
    timerDurationLabel: 'مدة التركيز',
    timerMinutesUnit: 'د',
    timerLinkedTaskLabel: 'ربط بمهمة حالية (اختياري)',
    timerNoLinkedTask: 'جلسة تركيز عامة',
    timerMarkLinkedDone: 'إكمال المهمة المرتبطة',
    timerSessionsToday: 'جلسات اليوم',
    timerFocusMinutesToday: 'دقائق التركيز اليوم',
    timerSoundOn: 'التنبيه الصوتي مفعّل',
    timerSoundOff: 'التنبيه الصوتي مكتوم',
    toastTimerFocusDone: 'انتهت جلسة التركيز! خذ استراحة قصيرة.',
    toastTimerBreakDone: 'انتهت الاستراحة، جاهز لجلسة جديدة؟',

    errorTitleRequired: 'يرجى كتابة عنوان واضح للمهمة.',
    errorTitleTooLong: 'العنوان طويل جداً عن الحد المسموح.',
    errorSubjectTooLong: 'اسم المادة طويل جداً (الحد الأقصى 80 حرفاً).',
    errorNotesTooLong: 'الملاحظات طويلة جداً عن الحد المسموح.',
    errorInvalidDate: 'يرجى اختيار تاريخ صحيح.',
    errorSessionTitleRequired: 'يرجى كتابة عنوان الجلسة الدراسية.',
    errorInvalidDay: 'يرجى اختيار يوم صحيح من الأسبوع.',
    errorInvalidTimeRange: 'يرجى إدخال وقت صحيح.',
    errorEndBeforeStart: 'وقت النهاية يجب أن يكون بعد وقت البداية.',
    errorExamTitleRequired: 'يرجى كتابة اسم الامتحان.',
    errorExamDateRequired: 'يرجى تحديد تاريخ الامتحان.',
    errorLocationTooLong: 'اسم المكان طويل جداً (الحد الأقصى 100 حرف).',
    errorAuthPopupBlocked: 'قام المتصفح بحظر نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة ثم حاول مجدداً.',
    errorAuthCancelled: 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.',
    errorAuthGeneric: 'تعذر إتمام تسجيل الدخول الآن. يرجى المحاولة مرة أخرى.',
    errorSaveFailed: 'تعذر حفظ التغييرات الآن. تحقق من اتصالك وحاول مجدداً.',
    errorLoadFailed: 'تعذر تحميل بياناتك حالياً. يرجى تحديث الصفحة والمحاولة مرة أخرى.',
    errorOffline: 'يبدو أن الاتصال بالإنترنت منقطع. يرجى التحقق من الشبكة والمحاولة مجدداً.',
    errorRateLimit: 'عدد الطلبات مرتفع جداً حالياً. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.',
    offlineBanner: 'لا يوجد اتصال بالإنترنت · سيتم حفظ شغلك على هذا الجهاز ومزامنته تلقائياً فور عودة الاتصال.',
    syncingBanner: 'جارٍ مزامنة تعديلاتك المحفوظة مع السحابة...',
    toastBackOnline: 'عاد الاتصال بالإنترنت، وتتم مزامنة بياناتك الآن.',
    toastDuplicateSkipped: 'هذا العنصر موجود مسبقاً، لذلك لم نكرر حفظه.',
    trashButtonLabel: 'المحذوفات',
    trashModalTitle: 'المحذوفات القابلة للاسترجاع',
    trashModalSubtitle: 'يمكنك استعادة أي مهمة أو جلسة أو امتحان محذوف بضغطة واحدة.',
    trashEmptyTitle: 'سلة المحذوفات فارغة',
    trashEmptyBody: 'عند حذف أي عنصر سيظهر هنا لتتمكن من استعادته متى أردت.',
    trashTypeTask: 'مهمة',
    trashTypeSession: 'جلسة جدول',
    trashTypeExam: 'امتحان',
    restoreItem: 'استعادة',
    deletePermanently: 'حذف نهائي',
    confirmPermanentDelete: 'هل أنت متأكد من الحذف النهائي؟ لا يمكن التراجع بعد ذلك.',
    toastItemPermanentDeleted: 'تم الحذف نهائياً.',
    errorUnexpectedTitle: 'حدث خطأ غير متوقع',
    errorUnexpectedBody: 'نعتذر عن هذا التوقف البسيط. يمكنك إعادة تحميل الصفحة للمتابعة بأمان.',
    reloadPage: 'إعادة تحميل الصفحة',
    footerCopyright: '© 2026 منهجي · Manhaji',
    loadingSession: 'جارٍ تحضير مساحتك الدراسية...',
    clearSearch: 'مسح البحث',

    privacyLink: 'سياسة الخصوصية',
    privacyTitle: 'سياسة الخصوصية',
    privacyUpdated: 'آخر تحديث: ديسمبر 2026',
    privacyIntro:
      'صُمّم «منهجي» ليكون مساحة دراسة آمنة وبسيطة للطلاب. نجمع أقل قدر ممكن من البيانات لتشغيل خطتك الدراسية فقط، ولا نبيع بياناتك أو نعرض أي إعلانات.',
    privacySections: [
      {
        title: '1. ما البيانات التي نجمعها؟',
        body: 'عند تسجيل الدخول بحساب Google نحفظ اسمك الظاهر وبريدك الإلكتروني والمرحلة الدراسية واللغة المفضلة، بالإضافة إلى المحتوى الذي تدخله بنفسك (المهام، الجدول الأسبوعي، والامتحانات). أما عند الدخول كضيف فلا نجمع اسمك أو بريدك الإلكتروني إطلاقاً.',
      },
      {
        title: '2. من يستطيع رؤية بياناتك؟',
        body: 'بياناتك معزولة ومربوطة بحسابك فقط؛ لا يمكن لأي طالب أو مستخدم آخر قراءتها أو تعديلها. كما يحتفظ المتصفح بسجل أخطاء تقني محدود يخفي البريد والمفاتيح والملاحظات للمساعدة في حل الأعطال فقط.',
      },
      {
        title: '3. مدة حفظ البيانات',
        body: '• وضع الضيف: تُحفظ بياناتك على جهازك فقط لمدة 24 ساعة، ثم تُحذف تلقائياً عند انتهاء المدة أو عند الخروج.\n• حساب Google: تبقى بياناتك محفوظة طالما حسابك نشطاً، حتى تحذف أي عنصر نهائياً أو تحذف حسابك بالكامل.\n• النسخ الاحتياطية اليومية (إن فعّلها المشرف): تُحفظ مؤقتاً حسب مدة الاحتفاظ المحددة في الخادم (مثلاً 7 إلى 30 يوماً) ثم تُحذف تلقائياً.\n• بلاغات المشاكل: تُحفظ مرتبطة بحسابك للمراجعة فقط وتُحذف عند حذف حسابك.',
      },
      {
        title: '4. العمل بدون إنترنت',
        body: 'يحفظ التطبيق نسخة محلية من بياناتك ضمن تخزين المتصفح الخاص بموقعك حتى لا يضيع شغلك عند انقطاع الشبكة، وتتم مزامنتها تلقائياً عند عودة الاتصال.',
      },
      {
        title: '5. حقوقك والتحكم في بياناتك',
        body: 'يمكنك تعديل بياناتك، استعادة العناصر من «المحذوفات»، أو حذف الحساب وجميع بياناته نهائياً في أي وقت من زر «حذف الحساب نهائياً» أسفل الصفحة.',
      },
    ],

    deleteAccountBtn: 'حذف الحساب نهائياً',
    deleteAccountGuestBtn: 'مسح بيانات الضيف',
    deleteAccountTitle: 'حذف الحساب وجميع البيانات نهائياً',
    deleteAccountGuestTitle: 'مسح جميع بيانات جلسة الضيف',
    deleteAccountWarning:
      'هذا الإجراء نهائي ولا يمكن التراجع عنه. سنطلب تأكيد هويتك عبر Google قبل البدء حتى لا يُحذف أي شيء بالخطأ.',
    deleteAccountGuestWarning:
      'سيتم مسح جميع المهام وجلسات الجدول والامتحانات المحفوظة على هذا المتصفح فوراً.',
    deleteAccountItems: [
      'ملفك الشخصي (الاسم، البريد، المرحلة، واللغة)',
      'جميع المهام الدراسية (النشطة والمحذوفة)',
      'جميع حصص الجدول الأسبوعي وتذكيرات الامتحانات',
      'بلاغات المشاكل والبيانات المحلية وسجل الأخطاء',
    ],
    deleteAccountConfirmWord: 'حذف',
    deleteAccountConfirmLabel: 'للتأكيد، اكتب كلمة «حذف» في الخانة التالية:',
    deleteAccountAction: 'نعم، احذف الحساب نهائياً',
    deletingAccount: 'جارٍ الحذف النهائي...',
    toastAccountDeleted: 'تم حذف حسابك وجميع بياناتك نهائياً.',
    toastGuestDataCleared: 'تم مسح جميع بيانات الضيف من هذا الجهاز.',
    errorDeleteAccountCancelled: 'تم إلغاء تأكيد الهوية، ولم يُحذف أي شيء من حسابك.',
    errorDeleteAccountFailed: 'تعذر إتمام حذف الحساب الآن. تحقق من اتصالك وحاول مجدداً.',

    reportIssueBtn: 'الإبلاغ عن مشكلة',
    reportTitle: 'الإبلاغ عن مشكلة أو اقتراح',
    reportSubtitle: 'أخبرنا بما واجهته لنحسّن التطبيق باستمرار. لا تكتب كلمات سر أو معلومات شخصية.',
    reportCategoryLabel: 'نوع البلاغ',
    reportCategories: {
      bug: 'مشكلة تقنية',
      suggestion: 'اقتراح تحسين',
      account: 'الحساب والمزامنة',
      other: 'أخرى',
    },
    reportPageLabel: 'القسم',
    reportPages: {
      tasks: 'المهام',
      schedule: 'الجدول الأسبوعي',
      exams: 'الامتحانات',
      timer: 'مؤقت الدراسة',
      account: 'الحساب والخصوصية',
      other: 'عام',
    },
    reportDescriptionLabel: 'وصف المشكلة',
    reportDescriptionPlaceholder: 'اشرح باختصار ماذا حدث وما الخطوة التي سبقته...',
    reportIncludeDiagnostics: 'إرفاق رمز الخطأ التقني فقط (إن وُجد)',
    reportDiagnosticsHint: 'لا يتضمن البريد الإلكتروني أو المهام أو أي بيانات شخصية.',
    reportSubmitBtn: 'إرسال البلاغ',
    reportSubmitting: 'جارٍ الإرسال...',
    reportCopyBtn: 'نسخ البلاغ لإرساله للمشرف',
    reportGuestNotice:
      'أنت في وضع الضيف؛ يمكنك نسخ تفاصيل البلاغ لإرساله إلى منسّق المدرسة أو تسجيل الدخول بحساب Google لإرساله مباشرة داخل التطبيق.',
    reportSuccessTitle: 'وصلنا بلاغك، شكراً لك!',
    reportSuccessBody: 'تم حفظ بلاغك بأمان. يمكنك إغلاق هذه النافذة ومتابعة دراستك.',
    toastReportSubmitted: 'تم إرسال البلاغ بنجاح.',
    toastReportCopied: 'تم نسخ نص البلاغ.',
    errorReportTooShort: 'يرجى كتابة وصف أوضح (5 أحرف على الأقل).',
    errorReportTooLong: 'وصف المشكلة طويل جداً (الحد الأقصى 1000 حرف).',
    errorReportFailed: 'تعذر إرسال البلاغ الآن. يرجى المحاولة بعد قليل.',

    installAppBtn: 'تثبيت التطبيق',
    iosInstallTitle: 'تثبيت منهجي على iPhone / iPad',
    iosInstallSubtitle: 'أضف التطبيق إلى شاشتك الرئيسية للفتح السريع بدون متصفح.',
    iosInstallStep1: 'اضغط زر المشاركة في شريط متصفح Safari.',
    iosInstallStep2: 'مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية».',
    iosInstallStep3: 'اضغط «إضافة» وسيظهر التطبيق بأيقونته على شاشتك الرئيسية.',
  },
  en: {
    brand: 'Manhaji',
    tagline: 'Smart Study Planner',
    heroTitle: 'Organize your study day with calm clarity',
    heroSubtitle:
      'A bilingual workspace built for learners from primary school to university—with a weekly schedule, exam reminders, focus timer, and Google sync crafted from Jordan.',
    signInGoogle: 'Continue with Google',
    continueAsGuest: 'Continue as Guest (24h saved)',
    signingIn: 'Signing in...',
    guestHint: 'Try every feature right away and link your Google account later without losing data.',
    privacyNote: 'Your data stays strictly inside your private account.',
    heroImageAlt: 'Sunlit minimalist study desk overlooking Amman with an open notebook, cobalt pen, and tablet',
    pillarOneTitle: 'Tailored to your stage',
    pillarOneBody: 'Primary, middle, secondary, or university—with subject suggestions that fit.',
    pillarTwoTitle: 'Complete time planning',
    pillarTwoBody: 'Tasks, weekly schedule, exam countdowns, focus timer, and real progress rate.',
    pillarThreeTitle: 'Google or Guest mode',
    pillarThreeBody: 'Start instantly as a 24-hour guest or link Google anytime to keep everything synced.',

    guestBadge: 'Guest mode',
    guestBannerPrefix: 'Saved locally for',
    guestBannerRemaining: 'left',
    linkGoogleBtn: 'Link Google account',
    linkingGoogle: 'Linking & migrating...',
    toastGuestLinked: 'Google account linked and all your data moved safely.',
    toastGuestExpired: 'Your 24-hour guest session expired. Starting with a fresh workspace.',
    exitGuest: 'Exit',

    stagePickerTitle: 'Choose your study stage',
    stagePickerSubtitle: 'We tailor subject suggestions to your stage. You can change this anytime.',
    stageSaveBtn: 'Save & continue',
    stageSaving: 'Saving...',
    stageChangeLabel: 'Stage',
    stageNames: {
      primary: 'Primary School',
      middle: 'Middle School',
      secondary: 'Secondary / High School',
      university: 'University',
    },
    stageDescriptions: {
      primary: 'Simple planning for daily homework and core school subjects.',
      middle: 'Track core courses, short quizzes, and weekly revision.',
      secondary: 'Structured schedules for sciences, humanities, and exam prep.',
      university: 'Organize university courses, projects, midterms, and focus blocks.',
    },
    toastStageUpdated: 'Study stage updated.',

    tabTasks: 'Tasks',
    tabSchedule: 'Weekly Schedule',
    tabExams: 'Exams',
    tabTimer: 'Study Timer',

    welcomePrefix: 'Welcome back',
    tasksHeading: 'My Study Tasks',
    tasksSubheading: 'Keep assignments, revisions, and deadlines in one calm place.',
    newTask: 'New Task',
    signOut: 'Sign out',
    statTotal: 'Total tasks',
    statPending: 'In progress',
    statCompleted: 'Completed',
    statDueToday: 'Due today',
    completionRateLabel: 'Completion rate',
    searchPlaceholder: 'Search title, subject, or notes...',
    filterAll: 'All',
    filterTodo: 'In progress',
    filterDone: 'Completed',
    priorityAll: 'All priorities',
    priorityLow: 'Low',
    priorityMedium: 'Medium',
    priorityHigh: 'High',
    emptyTitle: 'Your study space is ready',
    emptyBody: 'Add your first assignment or revision block to plan your week with clarity.',
    emptyCta: 'Add First Task',
    noResultsTitle: 'No matching tasks',
    noResultsBody: 'Try adjusting your search terms or clearing the active filters.',
    clearFilters: 'Reset filters',
    markComplete: 'Mark as completed',
    markPending: 'Move back to in progress',
    editTask: 'Edit task',
    deleteTask: 'Delete task',
    dueLabel: 'Due',
    overdueLabel: 'Overdue',
    todayLabel: 'Today',
    modalCreateTitle: 'Create New Task',
    modalEditTitle: 'Edit Task',
    fieldTitle: 'Task title',
    fieldTitlePlaceholder: 'e.g. Solve Chapter 3 calculus exercises',
    fieldSubject: 'Subject',
    fieldSubjectPlaceholder: 'Optional, e.g. Mathematics',
    fieldDueDate: 'Due date',
    fieldPriority: 'Priority',
    fieldNotes: 'Notes',
    fieldNotesPlaceholder: 'Add page numbers, chapters, or key reminders...',
    saveTask: 'Save changes',
    savingTask: 'Saving...',
    createTaskBtn: 'Add task',
    cancel: 'Cancel',
    close: 'Close',
    deleteConfirmTitle: 'Delete task?',
    deleteConfirmBody: 'This removes the task from your active list. You can undo right after deleting.',
    confirmDelete: 'Delete task',
    deleting: 'Deleting...',
    toastCreated: 'Task added.',
    toastUpdated: 'Changes saved.',
    toastCompleted: 'Task completed.',
    toastReopened: 'Task moved back to in progress.',
    toastDeleted: 'Task deleted.',
    toastRestored: 'Task restored.',
    undo: 'Undo',

    scheduleHeading: 'Weekly Schedule',
    scheduleSubheading: 'Map your weekly study sessions clearly from Sunday to Saturday.',
    addSession: 'Add Session',
    editSession: 'Edit session',
    deleteSession: 'Delete session',
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    dayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    fieldDay: 'Day',
    fieldStartTime: 'Start time',
    fieldEndTime: 'End time',
    fieldSessionTitlePlaceholder: 'e.g. Review motion equations',
    sessionModalCreate: 'Add Study Session',
    sessionModalEdit: 'Edit Study Session',
    scheduleEmptyDay: 'No sessions scheduled for this day',
    scheduleEmptyAll: 'Your weekly schedule is empty',
    scheduleEmptyAllBody: 'Add recurring study blocks so every day starts with a clear plan.',
    deleteSessionConfirmTitle: 'Delete study session?',
    deleteSessionConfirmBody: 'This will remove the session from your weekly schedule.',
    toastSessionCreated: 'Session added to schedule.',
    toastSessionUpdated: 'Session updated.',
    toastSessionDeleted: 'Session removed.',
    sessionsCountSuffix: 'sessions',

    examsHeading: 'Exam Reminders',
    examsSubheading: 'Stay ahead of upcoming exams with live day countdowns.',
    addExam: 'Add Exam',
    editExam: 'Edit exam',
    deleteExam: 'Delete exam',
    examModalCreate: 'Add Exam Reminder',
    examModalEdit: 'Edit Exam Reminder',
    fieldExamTitle: 'Exam name',
    fieldExamTitlePlaceholder: 'e.g. Physics Midterm',
    fieldExamDate: 'Exam date',
    fieldExamTime: 'Time (optional)',
    fieldLocation: 'Room or location (optional)',
    fieldLocationPlaceholder: 'e.g. Hall 204',
    upcomingExamsAlert: 'Upcoming exams within the next 7 days',
    examsEmptyTitle: 'No exams recorded yet',
    examsEmptyBody: 'Add your upcoming exam dates to track how many days remain to prepare.',
    upcomingSectionLabel: 'Upcoming exams',
    pastSectionLabel: 'Past exams',
    deleteExamConfirmTitle: 'Delete exam reminder?',
    deleteExamConfirmBody: 'This will remove the exam from your reminders list.',
    toastExamCreated: 'Exam reminder added.',
    toastExamUpdated: 'Exam reminder updated.',
    toastExamDeleted: 'Exam reminder removed.',

    timerHeading: 'Study Timer',
    timerSubheading: 'Stay focused in calm blocks with balanced breaks to protect your energy.',
    timerModeFocus: 'Focus',
    timerModeShortBreak: 'Short Break',
    timerModeLongBreak: 'Long Break',
    timerStart: 'Start',
    timerPause: 'Pause',
    timerReset: 'Reset',
    timerDurationLabel: 'Focus length',
    timerMinutesUnit: 'm',
    timerLinkedTaskLabel: 'Link to an active task (optional)',
    timerNoLinkedTask: 'General study session',
    timerMarkLinkedDone: 'Mark linked task done',
    timerSessionsToday: 'Sessions today',
    timerFocusMinutesToday: 'Focus minutes today',
    timerSoundOn: 'Alert sound on',
    timerSoundOff: 'Alert sound muted',
    toastTimerFocusDone: 'Focus session complete. Take a short break.',
    toastTimerBreakDone: 'Break finished. Ready for the next focus block?',

    errorTitleRequired: 'Please enter a task title.',
    errorTitleTooLong: 'Title exceeds the maximum length.',
    errorSubjectTooLong: 'Subject must be 80 characters or fewer.',
    errorNotesTooLong: 'Notes exceed the maximum length.',
    errorInvalidDate: 'Please select a valid date.',
    errorSessionTitleRequired: 'Please enter a session title.',
    errorInvalidDay: 'Please pick a valid day of the week.',
    errorInvalidTimeRange: 'Please enter a valid time.',
    errorEndBeforeStart: 'End time must be after start time.',
    errorExamTitleRequired: 'Please enter an exam name.',
    errorExamDateRequired: 'Please pick an exam date.',
    errorLocationTooLong: 'Location must be 100 characters or fewer.',
    errorAuthPopupBlocked: 'Your browser blocked the sign-in popup. Please allow popups and try again.',
    errorAuthCancelled: 'Sign-in was closed before finishing.',
    errorAuthGeneric: 'Could not complete sign-in right now. Please try again.',
    errorSaveFailed: 'Could not save your changes. Check your connection and try again.',
    errorLoadFailed: 'Could not load your data right now. Please refresh and try again.',
    errorOffline: 'You appear to be offline. Please check your connection and try again.',
    errorRateLimit: 'Too many requests in a short time. Please wait a moment and try again.',
    offlineBanner: 'You are offline · Your changes are saved on this device and will sync automatically when you reconnect.',
    syncingBanner: 'Syncing your saved changes with the cloud...',
    toastBackOnline: 'Back online. Syncing your changes now.',
    toastDuplicateSkipped: 'This item already exists, so we skipped creating a duplicate.',
    trashButtonLabel: 'Deleted',
    trashModalTitle: 'Recoverable Deleted Items',
    trashModalSubtitle: 'Restore any deleted task, schedule session, or exam in one tap.',
    trashEmptyTitle: 'No deleted items',
    trashEmptyBody: 'Items you delete appear here so you can restore them anytime.',
    trashTypeTask: 'Task',
    trashTypeSession: 'Session',
    trashTypeExam: 'Exam',
    restoreItem: 'Restore',
    deletePermanently: 'Delete forever',
    confirmPermanentDelete: 'Delete permanently? This cannot be undone.',
    toastItemPermanentDeleted: 'Deleted permanently.',
    errorUnexpectedTitle: 'Something went wrong',
    errorUnexpectedBody: 'Sorry for the interruption. Please reload the page to continue safely.',
    reloadPage: 'Reload page',
    footerCopyright: '© 2026 منهجي · Manhaji',
    loadingSession: 'Preparing your study space...',
    clearSearch: 'Clear search',

    privacyLink: 'Privacy Policy',
    privacyTitle: 'Privacy Policy',
    privacyUpdated: 'Last updated: December 2026',
    privacyIntro:
      'Manhaji is built as a calm, private study planner for students. We collect only the minimum data needed to run your study plan—no ads and no selling of personal data.',
    privacySections: [
      {
        title: '1. What data do we collect?',
        body: 'When you sign in with Google, we store your display name, email address, chosen study stage, language preference, and the study records you add (tasks, weekly schedule, and exams). In Guest mode we do not collect your name or email at all.',
      },
      {
        title: '2. Who can see your data?',
        body: 'Your records are isolated to your private account—no other student or user can read or edit them. Your browser also keeps a small error log that redacts emails, keys, and notes purely to help troubleshoot crashes.',
      },
      {
        title: '3. How long is data kept?',
        body: '• Guest mode: saved only on your device for 24 hours, then automatically cleared when expired or when you exit.\n• Google account: kept while your account is active until you permanently delete an item or delete your entire account.\n• Daily backups (when enabled by the operator): kept temporarily for the configured retention window (for example 7–30 days) and then automatically purged.\n• Issue reports: kept privately under your account for review and removed when you delete your account.',
      },
      {
        title: '4. Offline storage',
        body: 'The app caches your study plan inside your browser so your work is not lost if the internet drops. Edits sync automatically when you reconnect.',
      },
      {
        title: '5. Your rights and controls',
        body: 'You can edit records, restore items from Deleted, or permanently delete your account and all data anytime using the “Delete account forever” button in the footer.',
      },
    ],

    deleteAccountBtn: 'Delete account forever',
    deleteAccountGuestBtn: 'Clear guest data',
    deleteAccountTitle: 'Delete account and all data forever',
    deleteAccountGuestTitle: 'Clear all guest session data',
    deleteAccountWarning:
      'This action is permanent and cannot be undone. We will ask you to re-confirm with Google before deleting anything.',
    deleteAccountGuestWarning:
      'All tasks, schedule sessions, and exams saved in this browser will be erased immediately.',
    deleteAccountItems: [
      'Your profile (name, email, study stage, and language)',
      'All study tasks (active and deleted)',
      'All weekly schedule sessions and exam reminders',
      'Submitted issue reports, local cache, and error log',
    ],
    deleteAccountConfirmWord: 'DELETE',
    deleteAccountConfirmLabel: 'Type DELETE below to confirm permanent removal:',
    deleteAccountAction: 'Yes, delete everything forever',
    deletingAccount: 'Deleting permanently...',
    toastAccountDeleted: 'Your account and all data have been permanently deleted.',
    toastGuestDataCleared: 'All guest data has been cleared from this device.',
    errorDeleteAccountCancelled: 'Identity confirmation was cancelled. Nothing was deleted.',
    errorDeleteAccountFailed: 'Could not delete your account right now. Check your connection and try again.',

    reportIssueBtn: 'Report a problem',
    reportTitle: 'Report a problem or suggestion',
    reportSubtitle: 'Tell us what happened so we can improve the app. Never include passwords or private details.',
    reportCategoryLabel: 'Category',
    reportCategories: {
      bug: 'Technical issue',
      suggestion: 'Improvement idea',
      account: 'Account & sync',
      other: 'Other',
    },
    reportPageLabel: 'Section',
    reportPages: {
      tasks: 'Tasks',
      schedule: 'Weekly Schedule',
      exams: 'Exams',
      timer: 'Study Timer',
      account: 'Account & Privacy',
      other: 'General',
    },
    reportDescriptionLabel: 'Description',
    reportDescriptionPlaceholder: 'Briefly describe what happened and what you clicked right before...',
    reportIncludeDiagnostics: 'Attach latest technical error code only (if any)',
    reportDiagnosticsHint: 'Never includes your email, tasks, or personal notes.',
    reportSubmitBtn: 'Submit report',
    reportSubmitting: 'Submitting...',
    reportCopyBtn: 'Copy report for coordinator',
    reportGuestNotice:
      'In Guest mode, copy the summary below to share with your school coordinator, or sign in with Google to submit directly inside the app.',
    reportSuccessTitle: 'Report saved—thank you!',
    reportSuccessBody: 'Your report has been recorded safely. You can close this dialog and continue studying.',
    toastReportSubmitted: 'Report submitted successfully.',
    toastReportCopied: 'Report copied to clipboard.',
    errorReportTooShort: 'Please write a short description (at least 5 characters).',
    errorReportTooLong: 'Description exceeds the 1000-character limit.',
    errorReportFailed: 'Could not submit the report right now. Please try again shortly.',

    installAppBtn: 'Install App',
    iosInstallTitle: 'Install Manhaji on iPhone / iPad',
    iosInstallSubtitle: 'Add it to your Home Screen for quick standalone access.',
    iosInstallStep1: 'Tap the Share button in Safari toolbar.',
    iosInstallStep2: 'Scroll down and choose “Add to Home Screen”.',
    iosInstallStep3: 'Tap “Add” and Manhaji will appear on your Home Screen.',
  },
};
