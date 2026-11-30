// اسکیماهای zod کتابخانهٔ مداخلات — بدنهٔ درخواست snake_case (قرارداد ریپو)؛ پاسخ camelCase در سرویس
import { z } from 'zod';
import { LIBRARY_SECTION_KEYS } from './types';

const SECTION_TEXT_MAX = 20000;

export const LibrarySectionsSchema = z
  .object(
    Object.fromEntries(
      LIBRARY_SECTION_KEYS.map((k) => [k, z.string().max(SECTION_TEXT_MAX, `بخش ${k} بیش از حد طولانی است`).optional()])
    ) as Record<(typeof LIBRARY_SECTION_KEYS)[number], z.ZodOptional<z.ZodString>>
  )
  .strict();

export const LibraryReferencesSchema = z
  .array(z.string().trim().min(1, 'ارجاع خالی مجاز نیست').max(2000, 'هر ارجاع حداکثر ۲۰۰۰ نویسه است'))
  .max(20, 'حداکثر ۲۰ ارجاع برای هر مدخل');

export const LibrarySkillsSchema = z
  .array(z.string().trim().min(1).max(48))
  .max(12, 'حداکثر ۱۲ پیوند مهارت برای هر مدخل');

export const NewEntrySchema = z.object({
  title: z.string().trim().min(2, 'عنوان مدخل حداقل ۲ نویسه است').max(200, 'عنوان مدخل حداکثر ۲۰۰ نویسه است'),
  target_key: z.string().trim().min(1, 'کلید هدف الزامی است').max(48),
  sections: LibrarySectionsSchema.optional(),
  references: LibraryReferencesSchema.optional(),
  skill_keys: LibrarySkillsSchema.optional()
});

export const UpdateEntrySchema = z.object({
  title: z.string().trim().min(2, 'عنوان مدخل حداقل ۲ نویسه است').max(200, 'عنوان مدخل حداکثر ۲۰۰ نویسه است').optional(),
  sections: LibrarySectionsSchema.optional(),
  references: LibraryReferencesSchema.optional(),
  skill_keys: LibrarySkillsSchema.optional()
});

export const ReviewEntrySchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  note: z.string().trim().max(2000, 'یادداشت داوری حداکثر ۲۰۰۰ نویسه است').nullable().optional()
});

export const FeedbackSchema = z.object({
  kind: z.enum(['helpful', 'problem', 'suggestion']),
  body: z.string().trim().min(3, 'متن بازخورد حداقل ۳ نویسه است').max(2000, 'متن بازخورد حداکثر ۲۰۰۰ نویسه است'),
  version: z.number().int().positive().nullable().optional()
});

export const ResolveFeedbackSchema = z.object({
  resolution: z.string().trim().max(2000, 'جواب بازخورد حداکثر ۲۰۰۰ نویسه است').nullable().optional()
});

// تجربهٔ میدان روی هر محتوای کتابخانه (0135) — kind پنج‌گانهٔ محتوا، حکم سه‌حکمی، یادداشت اختیاری سقف ۵۰۰
export const CONTENT_FEEDBACK_KINDS = ['entry', 'exercise', 'game', 'family', 'skill'] as const;
export const CONTENT_FEEDBACK_VERDICTS = ['worked', 'adjusted', 'weak'] as const;

export const ContentFeedbackSchema = z.object({
  content_kind: z.enum(CONTENT_FEEDBACK_KINDS),
  content_key: z.string().trim().min(1, 'کلید محتوا الزامی است').max(120, 'کلید محتوا حداکثر ۱۲۰ نویسه است'),
  verdict: z.enum(CONTENT_FEEDBACK_VERDICTS),
  note: z.string().trim().max(500, 'یادداشت تجربه حداکثر ۵۰۰ نویسه است').nullable().optional()
});
