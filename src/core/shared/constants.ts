export const APPOINTMENT_STATUS = {
  SCHEDULED: 'scheduled',
  CANCELLED: 'cancelled'
} as const;

export const ATTENDANCE_STATUS = {
  PENDING: 'pending',
  PRESENT: 'present',
  ABSENT: 'absent',
  LATE: 'late',
  CANCELLED: 'cancelled'
} as const;

export const STAFF_ROLES = ['manager', 'therapist', 'secretary', 'supervisor'] as const;

export const SCHOOL_KINDS = ['school', 'kindergarten'] as const;

export const SLOT_MINUTES = 15;

export const MIN_APPOINTMENT_MINUTES = 15;
export const MAX_APPOINTMENT_MINUTES = 240;

export const SESSION_TYPE_KEYS = ['individual', 'group', 'family_ed', 'teacher_ed', 'mental_ot'] as const;

export type SessionTypeKey = (typeof SESSION_TYPE_KEYS)[number];

export const SESSION_TYPES: readonly { key: SessionTypeKey; label: string; durationMin: number; hint: string }[] = [
  { key: 'individual', label: 'مداخله فردی', durationMin: 45, hint: 'جلسهٔ یک‌به‌یک درمانگر با دانش‌آموز' },
  { key: 'group', label: 'مداخله گروهی', durationMin: 60, hint: 'جلسهٔ گروهی — چند دانش‌آموز با هم' },
  { key: 'family_ed', label: 'آموزش خانواده‌محور', durationMin: 60, hint: 'آموزش و توانمندسازی خانواده' },
  { key: 'teacher_ed', label: 'آموزش آموزگاران', durationMin: 50, hint: 'آموزش و توانمندسازی آموزگاران و کارکنان مدارس' },
  { key: 'mental_ot', label: 'کاردرمانی ذهنی', durationMin: 45, hint: 'توانبخشی شناختی با پروتکل کاردرمانی ذهنی' }
];

export const STUDENT_PATHWAYS = ['learning', 'rehab'] as const;

export type StudentPathway = (typeof STUDENT_PATHWAYS)[number];

export const STUDENT_PROTOCOLS = ['learning', 'slow_learner', 'mental_ot', 'rehab'] as const;

export type StudentProtocol = (typeof STUDENT_PROTOCOLS)[number];

export const STUDENT_PROTOCOL_LABELS: Record<StudentProtocol, string> = {
  learning: 'پروتکل اختلال یادگیری',
  slow_learner: 'پروتکل دیرآموز',
  mental_ot: 'پروتکل کاردرمانی ذهنی',
  rehab: 'پروتکل توانبخشی ذهنی-جسمی'
};

export const NEED_PROTOCOL_SUGGESTIONS: Record<string, { protocol: StudentProtocol; secondary: StudentProtocol | null } | null> = {
  dyslexia: { protocol: 'learning', secondary: null },
  dysgraphia: { protocol: 'learning', secondary: null },
  dyscalculia: { protocol: 'learning', secondary: null },
  adhd: { protocol: 'mental_ot', secondary: 'learning' },
  autism: { protocol: 'mental_ot', secondary: 'rehab' },
  speech_language: { protocol: 'mental_ot', secondary: null },
  anxiety: { protocol: 'mental_ot', secondary: null },
  motor_coordination: { protocol: 'mental_ot', secondary: 'rehab' },
  slow_learner: { protocol: 'slow_learner', secondary: 'mental_ot' },
  intellectual_disability: { protocol: 'slow_learner', secondary: 'rehab' },
  global_developmental_delay: { protocol: 'rehab', secondary: 'mental_ot' },
  social_communication: { protocol: 'mental_ot', secondary: null },
  tic: { protocol: 'mental_ot', secondary: null },
  other: null
};

export const TEHRAN_OFFSET_MINUTES = 210;

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const NOTIFICATION_CHANNELS = ['bale', 'internal'] as const;

export const NOTIFICATION_STATUSES = ['pending', 'sent', 'failed', 'skipped'] as const;

export const NOTIFICATION_TEMPLATES = [
  'appointment_reminder',
  'appointment_created',
  'appointment_changed',
  'appointment_cancelled',
  'staff_appointment_created',
  'staff_appointment_changed',
  'staff_appointment_cancelled',
  'bot_welcome',
  'bot_help',
  'bot_link_success',
  'bot_link_invalid',
  'bot_link_already',
  'bot_myid',
  'generic',
  'announcement',
  'attendance_absent',
  'staff_attendance_nudge',
  'teacher_appointment_created',
  'teacher_appointment_changed',
  'teacher_appointment_cancelled',
  'teacher_report',
  'family_report',
  'bot_identify_staff',
  'bot_identify_students',
  'bot_identify_notfound',
  'bot_identify_invalid',
  'bot_identify_ambiguous',
  'bot_cancel_ask',
  'bot_cancel_success',
  'bot_cancel_conflict',
  'bot_cancel_rejected',

  'todo_assigned',

  'digest_staff',
  'digest_family',
  'digest_class',
  'followup_nudge',
  'reassessment_due',
  'bot_followup_done',
  'bot_followup_rejected',
  'bot_followups_denied',
  'bot_attendance_denied',

  'bot_help_guest',
  'bot_help_office',
  'bot_help_therapist',
  'bot_help_class',
  'bot_help_parent',
  'bot_unlink_confirm',
  'bot_unlink_done',
  'bot_unlink_not_connected',
  'bot_unlink_cancelled',
  'bot_class_activity_denied',

  'waitlist_slot_freed',

  'homework_assigned',
  'bot_exercise_denied',
  'bot_exercise_disabled',
  'bot_exercise_empty',
  'bot_exercise_sent',

  'homework_returned',
  'bot_submission_received',
  'bot_submission_no_pending',
  'bot_submission_unavailable',
  'bot_submission_failed',
  'bot_submission_too_large',
  'bot_submission_bad_type',
  'bot_submission_denied',

  'bot_about',

  'bot_contact',
  'bot_activities',
  'bot_public_files',
  'bot_public_files_stale',
  'bot_file_sent',
  'bot_file_unavailable',
  'bot_file_failed',
  'bot_family_link_denied',
  'bot_help_supervisor',

  'bot_services',
  'bot_auth_guide',
  'bot_pending_homework',
  'bot_class_activity',

  'bot_checklist_result',
  'homework_graded',
  'bot_case_events_disabled',

  'bot_checklist_link',

  'bot_teacher_checklist_link',

  'doc_request_sent',
  'bot_doc_received',
  'bot_doc_bad_type',
  'bot_doc_too_large',
  'bot_doc_failed'
] as const;

export const MAX_DISPATCH_ATTEMPTS = 5;

export const REMINDER_HORIZON_HOURS = 24;

export const DEFAULT_REMINDER_HOURS_BEFORE = 2;

export const REMINDER_CRONS = ['0 17 * * *', '30 6 * * *'] as const;

export const BATCH_CRON = '30 14 * * *' as const;

export const BATCH_MIN_LEAD_HOURS = 12;

export const DIGEST_CRON = '0 4 * * *' as const;

/** سینک اعلان از شبکهٔ مراکز (قرارداد m1.5) — هر ۱۵ دقیقه؛ با env خالی خاموش است */
export const CP_SYNC_CRON = '*/15 * * * *' as const;

export const LINK_CODE_LENGTH = 6;

export const DEFAULT_CLINIC_NAME = 'مرکز جامع';

export const SETTING_KEYS = {
  CENTER_HOURS: 'center_hours',
  CLINIC_NAME: 'clinic_name',
  DEFAULT_REMINDER_HOURS: 'default_reminder_hours',
  NOTIFY_ON_CREATE: 'notify_on_create',
  NOTIFY_ON_MOVE: 'notify_on_move',
  NOTIFY_ON_CANCEL: 'notify_on_cancel',
  NOTIFY_DIGEST: 'notify_digest',
  NOTIFY_WAITLIST: 'notify_waitlist',
  EXERCISE_BANK_ENABLED: 'exercise_bank_enabled',
  SCREENING_TARGETS: 'screening_targets',
  CLINIC_PHONE: 'clinic_phone',
  NOTIFY_BATCH_HOUR: 'notify_batch_hour',
  SCORING_CONFIG: 'scoring_config',
  BOT_USERNAME: 'bot_username',
  BOT_ABOUT: 'bot_about', // ۱.۲۵.۵۷ — متن «دربارهٔ مرکز» بات، قابل ویرایش توسط کاربر
  BALE_BOT_TOKEN: 'bale_bot_token', // ۱.۲۵.۵۷ — توکن بات وقتی env نیست، از DB؛ هرگز در پاسخ GET نمی‌رود
  BACKUP_DESTINATIONS: 'backup_destinations', // مقصدهای ارسال پشتیبان به بله (JSON)
  BACKUP_AUTO_SEND: 'backup_auto_send' // پشتیبان خودکار شبانه (JSON)
} as const;

// ─── ارسال پشتیبان به آیدی بله ───
export const BACKUP_MAX_DESTINATIONS = 10;
export const BACKUP_MAX_SEND_BYTES = 48 * 1024 * 1024; // سقف امن زیر سقف ~۵۰ مگابایت بله
export const BACKUP_CHAT_ID_RE = /^-?\d{3,32}$/; // آیدی عددی بله (کاربر/گروه/کانال)

export const DEFAULT_SETTINGS = {
  [SETTING_KEYS.CLINIC_NAME]: DEFAULT_CLINIC_NAME,
  [SETTING_KEYS.DEFAULT_REMINDER_HOURS]: DEFAULT_REMINDER_HOURS_BEFORE,
  [SETTING_KEYS.NOTIFY_ON_CREATE]: true,
  [SETTING_KEYS.NOTIFY_ON_MOVE]: true,
  [SETTING_KEYS.NOTIFY_ON_CANCEL]: true,
  [SETTING_KEYS.NOTIFY_DIGEST]: true,
  [SETTING_KEYS.NOTIFY_WAITLIST]: true,
  [SETTING_KEYS.EXERCISE_BANK_ENABLED]: true,
  [SETTING_KEYS.SCREENING_TARGETS]: [],
  [SETTING_KEYS.CLINIC_PHONE]: '',
  [SETTING_KEYS.NOTIFY_BATCH_HOUR]: 18,
  [SETTING_KEYS.BOT_USERNAME]: '',
  [SETTING_KEYS.BOT_ABOUT]: '' // خالی = متن پیش‌فرض خودِ سامانه در templates
} as const;

export interface ScreeningTargetConfig {
  year: number;
  month: number | null;
  target: number;
  title?: string | null;
  from?: string | null;
  to?: string | null;
}

export const SCREENING_TARGETS_MAX = 60;

export const DEFAULT_CENTER_HOURS: { weekday: number; startMinute: number; endMinute: number }[] = [
  { weekday: 0, startMinute: 9 * 60, endMinute: 17 * 60 },
  { weekday: 1, startMinute: 9 * 60, endMinute: 17 * 60 },
  { weekday: 2, startMinute: 9 * 60, endMinute: 17 * 60 },
  { weekday: 3, startMinute: 9 * 60, endMinute: 17 * 60 },
  { weekday: 4, startMinute: 9 * 60, endMinute: 13 * 60 }
];

export const ANNOUNCEMENT_TITLE_MAX = 120;

export const ANNOUNCEMENT_BODY_MAX = 2000;

export const KNOWLEDGE_TITLE_MAX = 140;

export const KNOWLEDGE_BODY_MAX = 6000;

export const KNOWLEDGE_CATEGORIES = ['tip', 'protocol', 'article', 'news'] as const;

export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number];

export const STAFF_ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'leave', 'sick'] as const;

export const STAFF_ATTENDANCE_NOTE_MAX = 300;

export const STAFF_ATTENDANCE_MAX_RANGE_DAYS = 366;

export const TAG_CATEGORIES = ['disorder', 'grade', 'school_type', 'custom'] as const;

export const MAX_TAGS_PER_STUDENT = 30;

export const MAX_FILE_BYTES = 512 * 1024;

export const ALLOWED_FILE_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv'
] as const;

export const EXERCISE_FORMATS = ['worksheet', 'homework', 'game', 'instruction', 'family'] as const; // +آموزش خانواده · +تکلیف (نوع کارت کتابخانهٔ طرح درمان)

export const EXERCISE_AUDIENCES = ['child', 'therapist', 'family', 'teacher'] as const; // مخاطب تمرین — سند جهت‌گیری بانک تمرین §۵؛ مقادیر نهایی پس از ممیزی داده تثبیت می‌شوند

export const EXERCISE_DURATION_MAX_MINUTES = 600; // سقف «مدت تقریبی» ثبت‌شدنی — شناسنامهٔ تمرین §۴ (اختیاری)

export const EXERCISE_TITLE_MAX = 150;

export const EXERCISE_DESCRIPTION_MAX = 2000;

export const MAX_EXERCISE_FILE_BYTES = 512 * 1024;

export const MAX_EXERCISE_PANEL_FILE_BYTES = 50 * 1024 * 1024;

export const MAX_EXERCISE_FILES_PER_UPLOAD = 10;

export const MAX_EXERCISE_UPLOAD_CHUNK_BYTES = 1024 * 1024;

export const MAX_EXERCISE_ATTACHMENT_COUNT = 20;

export const EXERCISE_PACKAGE_TITLE_MAX = 150;

export const MAX_EXERCISE_PACKAGE_TAGS = 10;

export const MAX_EXERCISE_PACKAGE_ITEMS = 30;

export const MAX_EXERCISE_BATCH_ITEMS = 20;

export const EXERCISE_BATCH_NOTE_MAX = 500;

export const MAX_EXERCISE_BATCH_LINKS = 10;

export const MAX_EXB_BATCH_ATTACH = 6;

export const MAX_EXB_PARENT_FILES = 6;

export const ALLOWED_EXERCISE_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime', //.mov
  'video/x-m4v',
  'video/x-msvideo', //.avi
  'video/avi',
  'video/x-matroska', //.mkv
  'video/3gpp', //.3gp
  'video/x-ms-wmv', //.wmv
  'video/mpeg'
] as const;

export const ALLOWED_EXERCISE_FILE_MIME_TYPES = [
  ...ALLOWED_FILE_MIME_TYPES,
  'text/html',
  ...ALLOWED_EXERCISE_VIDEO_MIME_TYPES
] as const;

export const EXB_PAGE_SIZE = 5;

export const EXB_DOWNLOAD_TTL_SECONDS = 7 * 24 * 60 * 60;

export const SUBMISSION_ATTACH_WINDOW_HOURS = 48;

export const SUBMISSION_NOTE_MAX = 500;

export const CASE_EVENT_FILL_EXPIRY_HOURS = 168;

export const EXERCISE_FEEDBACK_MAX = 1000;
export const EXERCISE_FEEDBACK_MIN = 2;

export const CLASS_NAME_MAX = 120;

export const TEACHER_NAME_MAX = 120;

export const SEARCH_QUERY_MIN_LENGTH = 2;

export const SEARCH_QUERY_MAX_LENGTH = 60;

export const DAY_NOTE_BODY_MAX = 2000;

export const DAY_NOTE_KINDS = ['human', 'system'] as const;

export const NEXT_ACTION_VALUES = ['none', 'follow_up', 'next_appointment', 'contact', 'referral'] as const;

export const SESSION_NOTE_MAX = 2000;

export const STUDENT_GRADES = ['پیش‌دبستانی', 'اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'] as const;

export const PLACEHOLDER_NATIONAL_ID_PREFIX = 'NAS-';

export const EDUCATION_HISTORY_YEAR_MAX = 20;
export const EDUCATION_HISTORY_SCHOOL_MAX = 200;
export const EDUCATION_HISTORY_LEVEL_MAX = 100;
export const EDUCATION_HISTORY_NOTE_MAX = 1000;

export const STAFF_USERNAME_MIN = 3;
export const STAFF_USERNAME_MAX = 40;
export const STAFF_PHONE_MAX = 20;
export const STAFF_PASSWORD_MIN = 8; /* ۱.۲۷.۸۶ — از ۴ به ۸: حداقلِ متعارف برای رمز کارمند */
export const STAFF_PASSWORD_MAX = 64;

export const FOLLOWUP_STATUSES = ['open', 'in_progress', 'done', 'cancelled'] as const;

export const FOLLOWUP_OPEN_STATUSES = ['open', 'in_progress'] as const;

export const FOLLOWUP_ENTITY_TYPES = ['appointment', 'student', 'waitlist', 'case_event'] as const;

export const FOLLOWUP_TITLE_MAX = 200;

export const FOLLOWUP_DEFAULT_DUE_DAYS = 7;

export const FOLLOWUP_LIST_LIMIT = 500;

export const WAITLIST_SOURCES = ['self', 'school', 'teacher', 'doctor', 'other'] as const;

export const WAITLIST_PRIORITIES = ['normal', 'urgent'] as const;

export const WAITLIST_STATUSES = [
  'waiting',
  'called',
  'scheduled',
  'admitted',
  'rejected',
  'no_show',
  'cancelled'
] as const;

export const WAITLIST_OPEN_STATUSES = ['waiting', 'called'] as const;

export const WAITLIST_QUEUE_STATUSES = ['waiting', 'called', 'scheduled'] as const;

export const WAITLIST_NAME_MAX = 120;
export const WAITLIST_SERVICE_TYPE_MAX = 120;
export const WAITLIST_NOTE_MAX = 1000;
export const WAITLIST_LIST_LIMIT = 500;

export const WAITLIST_ALERT_DAYS = 7;

/* ─── معرفی به مرکز (waitlist_referrals — v1.27.33 · REFERRAL-DESIGN.md) ───
 * enumها الگوی D7: در SQL هیچ CHECKی نیست؛ اعمال رنج فقط از مسیر همین ثابت‌ها + zod. */
export const REFERRAL_ROLES = ['family', 'teacher'] as const;
export const REFERRAL_CHANNELS = ['web', 'bot', 'manual'] as const;
export const REFERRAL_STATUSES = ['new', 'accepted', 'rejected'] as const;
/* ۱.۲۷.۳۶ — سطح سه‌گانهٔ فرم تکمیلی خانواده (فرهنگی/مالی/همکاری) — «نمی‌دانم» سمت UI با null می‌آید */
export const REFERRAL_FAMILY_LEVELS = [
  'low',
  'mid',
  'high'
] as const;

export const REFERRAL_CATEGORIES = [
  'delayed',
  'learning_disorder',
  'intellectual',
  'behavioral',
  'autism',
  'speech',
  'other'
] as const;
export const REFERRAL_CHILDREN_MAX = 50;      // سقف ثبت دسته‌ای معلم در هر بار
export const REFERRAL_CONCERN_MAX = 1000;     // شرح دغدغهٔ اصلی
export const REFERRAL_REJECT_REASON_MAX = 300;
export const REFERRAL_LIST_LIMIT = 500;
export const REFERRAL_RATE_PER_HOUR = 20;      // به‌ازای هر IP — بدنه‌های >۸KB اصلاً پارس نمی‌شوند
export const REFERRAL_RATE_PER_CHAT = 5;       // به‌ازای هر توکن بات (سقف پنجرهٔ یک‌ساعته)

/* ─── فرم‌ساز تعاملی عمومی (form-builder — v1.27.34 · REFERRAL-DESIGN §A) ─── */
export const FORM_BLOCK_KINDS = [
  'text',
  'longtext',
  'number',
  'phone',
  'select',
  'multi',
  'yes_no',
  'note'
] as const;
export const FORM_TITLE_MAX = 120;
export const FORM_DESCRIPTION_MAX = 500;
export const FORM_BLOCKS_MAX = 60;
export const FORM_BLOCK_LABEL_MAX = 200;
export const FORM_BLOCK_OPTIONS_MAX = 12;
export const FORM_OPTION_MAX = 100;
export const FORM_NOTE_MAX = 2000;
export const FORM_RESPONSE_LIMIT = 500;
export const FORM_RATE_PER_HOUR = 30;          // به‌ازای هر IP برای ثبت پاسخ عمومی

export const TODO_STATUSES = ['pending', 'done'] as const;

export const TODO_PRIORITIES = ['normal', 'urgent'] as const;

export const TODO_BOXES = ['inbox', 'outbox'] as const;

export const TODO_TITLE_MAX = 200;
export const TODO_NOTE_MAX = 1000;
export const TODO_CHECKLIST_MAX = 20;
export const TODO_CHECKLIST_ITEM_MAX = 200;

export const STUDENT_CASE_STATUSES = [
  'identified',
  'awaiting_assessment',
  'in_intervention',
  'monitoring',
  'archived'
] as const;

export type StudentCaseStatus = (typeof STUDENT_CASE_STATUSES)[number];

export const SPECIAL_NEED_TYPES = [
  'dyslexia',
  'dysgraphia',
  'dyscalculia',
  'adhd',
  'autism',
  'speech_language',
  'anxiety',
  'motor_coordination',
  'slow_learner',
  'other'
] as const;

export type SpecialNeedType = (typeof SPECIAL_NEED_TYPES)[number];

export const SPECIAL_NEED_SEVERITIES = ['mild', 'moderate', 'severe'] as const;

export type SpecialNeedSeverity = (typeof SPECIAL_NEED_SEVERITIES)[number];

// ─── کلر بوک مرکز (خط زمانی فعالیت‌ها + تقویم اجرایی) ───
export const CLEARBOOK_TITLE_MAX = 150;
export const CLEARBOOK_BODY_MAX = 4000;
export const CLEARBOOK_TAG_MAX = 40;
export const CLEARBOOK_TAGS_PER_ENTRY_MAX = 8;
export const CLEARBOOK_PLAN_TITLE_MAX = 150;
export const CLEARBOOK_PLAN_ACTIONS_MAX = 2000;
export const CLEARBOOK_CAPTION_MAX = 120;
export const CLEARBOOK_FILES_PER_UPLOAD_MAX = 10;
export const CLEARBOOK_ATTACHMENTS_PER_ENTRY_MAX = 30;
export const CLEARBOOK_ENTRY_PAGE_SIZE = 50;
export const CLEARBOOK_ENTRY_PAGE_MAX = 200;
export const CLEARBOOK_PLAN_STATUSES = ['planned', 'active', 'done'] as const;

export type ClearbookPlanStatus = (typeof CLEARBOOK_PLAN_STATUSES)[number];

export const CLEARBOOK_PLAN_STATUS_LABELS: Record<ClearbookPlanStatus, string> = {
  planned: 'برنامه‌ریزی‌شده',
  active: 'در جریان',
  done: 'تکمیل'
};

// ─── گزارش باگ سامانه به پشتیبانی CP (بازاعمال ۱.۲۵.۵۱ — مایگریشن 0101) ───
// قرارداد گیرندهٔ CP (m7): POST /api/node/feedback — NodeFeedbackSubmitSchema.
// محدوده‌ها عیناً هم‌قرارداد CP است تا گزارش هرگز در سمت CP رد نشود.
export const BUG_REPORT_AREA_ID_MAX = 60;
export const BUG_REPORT_AREAS_MAX = 24;
export const BUG_REPORT_DESCRIPTION_MAX = 2000;
export const BUG_REPORT_PAGE_MAX = 300;
export const BUG_REPORT_VERSION_MAX = 40;
export const BUG_REPORT_SEVERITIES = ['minor', 'major', 'critical'] as const;

export type BugReportSeverity = (typeof BUG_REPORT_SEVERITIES)[number];

/** شناسهٔ ماژول‌های گزارش‌پذیر — هم‌قرارداد نقشهٔ برچسب CP («گزارش باگ» پنل شبکه) */
export const BUG_REPORT_AREAS = [
  { id: 'appointments', label: 'نوبت‌دهی و تقویم' },
  { id: 'working-day', label: 'روز کاری' },
  { id: 'screening', label: 'سنجش روزانه' },
  { id: 'students', label: 'دانش‌آموزان و پرونده' },
  { id: 'treatment-plans', label: 'طرح درمان' },
  { id: 'exercises', label: 'کارت‌های آماده' },
  { id: 'games', label: 'بازی‌ها' },
  { id: 'reports', label: 'گزارش‌ها و شاخص‌ها' },
  { id: 'announcements', label: 'اعلان‌ها' },
  { id: 'finance', label: 'بودجه و مالی' },
  { id: 'staff', label: 'کارکنان و دسترسی‌ها' },
  { id: 'other', label: 'بخش دیگر / کلی' }
] as const;

export const BUG_REPORT_AREA_IDS: readonly string[] = BUG_REPORT_AREAS.map((a) => a.id);

// ─── ۱.۲۵.۵۹ — کلید فرم‌های سیستمی تازهٔ رجیستری (migration 0104) ───
export const HOME_MONITOR_EVENT_KEY = 'ce-home-monitor-v2'; // پایش در خانه — هشت زیرمقیاس = هشت سازهٔ صورت‌بندی
export const CENTER_SURVEY_EVENT_KEY = 'ce-center-survey-v1'; // نظرسنجی عمومی (۱.۲۵.۵۹ — از ۱.۲۵.۶۰ فقط تاریخی؛ ساخت تازه بازنشسته)

// ─── ۱.۲۵.۶۰ — خانوادهٔ نظرسنجی‌های خانواده (ماژول مستقل فقط-مدیر) ───
/** دو فرم سیستمی ساخت‌یافتهٔ تازه — پایان دوره (ترخیص/اتمام جلسه‌ها) و حین درمان */
export const SURVEY_DISCHARGE_EVENT_KEY = 'ce-survey-discharge-v1';
export const SURVEY_PROGRESS_EVENT_KEY = 'ce-survey-progress-v1';
/** کلیدهای سازندهٔ خانوادهٔ نظرسنجی — فهرست، صف عمومی و KPI همه با همین مجموعه کار می‌کنند */
export const FAMILY_SURVEY_EVENT_KEYS = [CENTER_SURVEY_EVENT_KEY, SURVEY_DISCHARGE_EVENT_KEY, SURVEY_PROGRESS_EVENT_KEY] as const;
/** نوع نظرسنجی ← کلید رجیستری؛ «general» فقط برای رویدادهای تاریخی ce-center-survey-v1 */
export const SURVEY_KIND_EVENT_KEYS = {
  general: CENTER_SURVEY_EVENT_KEY,
  discharge: SURVEY_DISCHARGE_EVENT_KEY,
  progress: SURVEY_PROGRESS_EVENT_KEY
} as const;
