import { z } from 'zod';

const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

export const bulkDeleteGraduatedSchema = z.object({
  studentIds: z
    .array(z.string().regex(OBJECT_ID_RE, 'Invalid student id'))
    .min(1, 'Please select at least one graduated student')
    .max(1000, 'Maximum 1000 records can be deleted at once'),
});
