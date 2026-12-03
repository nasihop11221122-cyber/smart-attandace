import { z } from 'zod';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

const isRealDate = (value) => {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const dateField = z
  .string()
  .refine(isRealDate, 'Please select a valid date (YYYY-MM-DD)');

const passwordField = z
  .string()
  .min(1, 'Please enter your account password to confirm')
  .max(72, 'Invalid password');

/**
 * Shared factory for Principal (school) and Admin (college) clear-history requests.
 * Requires explicit scope so an empty filter can never wipe everything unintentionally.
 */
const buildClearSchema = (mode) =>
  z
    .object({
      scope: z.enum(['all', 'class', 'beforeDate']),
      className: z.string().trim().min(1).max(100).optional(),
      classId: z.string().regex(OBJECT_ID_RE, 'Please select a valid class').optional(),
      beforeDate: dateField.optional(),
      resetCourseDates: z.boolean().optional().default(true),
      password: passwordField,
    })
    .superRefine((val, ctx) => {
      if (val.scope === 'class') {
        if (mode === 'school' && !val.className) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Please select a class to clear',
          });
        }
        if (mode === 'college' && !val.classId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Please select a class to clear',
          });
        }
      }
      if (val.scope === 'beforeDate' && !val.beforeDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please select a cutoff date',
        });
      }
    });

export const clearSchoolHistorySchema = buildClearSchema('school');
export const clearAdminHistorySchema = buildClearSchema('college');
export { isRealDate };
