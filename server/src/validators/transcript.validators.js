import { z } from 'zod';

const ACADEMIC_YEAR_REGEX = /^\d{4}\/\d{4}$/;

// REQ-55: academic year must use the project's YYYY/YYYY format.
export const transcriptQuerySchema = z
  .object({
    academicYear: z
      .string()
      .regex(ACADEMIC_YEAR_REGEX, 'Academic year must look like 2025/2026')
      .optional(),
  })
  .strict();