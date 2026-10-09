import { parse } from 'csv-parse/sync';
import { Course } from '../models/Course.js';
import { AppError } from '../utils/AppError.js';
import { prerequisiteErrors } from './course.service.js';
import { createCourseSchema } from '../validators/course.validators.js';

const requiredColumns = [
  'code',
  'name',
  'creditHours',
  'type',
  'faculty',
  'majors',
  'recommendedSemester',
  'offeringSeasons',
  'prerequisites',
];
const componentHours = ['lectureHours', 'tutorialHours', 'labHours'];
const numberColumns = ['creditHours', 'recommendedSemester', ...componentHours];
const listColumns = ['majors', 'offeringSeasons', 'prerequisites'];

// REQ-128: validate every row before starting database writes.
export function parseCourseCsv(buffer) {
  let records;
  try {
    records = parse(buffer, {
      bom: true,
      trim: true,
      skip_empty_lines: true,
      info: true,
      relax_column_count: true,
    });
  } catch (error) {
    throw new AppError(400, 'The CSV could not be read. No courses were imported', [
      {
        field: `row ${error.lines ?? '?'}`,
        message: 'Invalid CSV syntax. Check quotes and separators',
      },
    ]);
  }
  if (records.length < 2) throw new AppError(400, 'Include a header and at least one course row');
  const headers = records[0].record;
  const headerErrors = [];
  for (const column of requiredColumns) {
    if (!headers.includes(column))
      headerErrors.push({ field: 'header', message: `Missing column: ${column}` });
  }
  for (const column of headers) {
    if (![...requiredColumns, ...componentHours].includes(column))
      headerErrors.push({ field: 'header', message: `Unknown column: ${column}` });
  }
  if (new Set(headers).size !== headers.length)
    headerErrors.push({ field: 'header', message: 'Column names must be unique' });
  if (headerErrors.length)
    throw new AppError(400, 'Fix the CSV header. No courses were imported', headerErrors);
  const errors = [];
  const courses = [];
  const seen = new Map();
  for (const { record, info } of records.slice(1)) {
    const row = info.lines;
    if (record.length !== headers.length) {
      errors.push({ field: `row ${row}`, message: 'Number of values does not match the header' });
      continue;
    }
    const input = Object.fromEntries(headers.map((header, index) => [header, record[index]]));
    for (const column of numberColumns) {
      if (column in input) input[column] = input[column] === '' ? NaN : Number(input[column]);
    }
    for (const column of listColumns)
      input[column] = input[column] ? input[column].split(';').map((value) => value.trim()) : [];
    const result = createCourseSchema.safeParse(input);
    if (!result.success) {
      for (const issue of result.error.issues)
        errors.push({ field: `row ${row}.${issue.path.join('.')}`, message: issue.message });
      continue;
    }
    if (seen.has(result.data.code)) {
      errors.push({
        field: `row ${row}.code`,
        message: `Duplicate code ${result.data.code}; first appears on row ${seen.get(result.data.code)}`,
      });
    }
    seen.set(result.data.code, row);
    // Preserve existing hours when optional columns are absent from the file.
    for (const column of componentHours) if (!headers.includes(column)) delete result.data[column];
    courses.push(result.data);
  }
  if (errors.length)
    throw new AppError(400, 'Fix all CSV errors. No courses were imported', errors);
  return courses;
}

// REQ-128: upsert by normalized code; roll back the whole file on any write failure.
export async function importCourses(buffer) {
  const courses = parseCourseCsv(buffer);
  // REQ-128: a prerequisite must be in the catalogue already or elsewhere in this file
  const errors = await prerequisiteErrors(
    courses.map(({ code, prerequisites }) => ({
      code,
      prerequisites,
      field: `${code}.prerequisites`,
    })),
  );
  if (errors.length)
    throw new AppError(400, 'Fix all CSV errors. No courses were imported', errors);
  try {
    return await Course.db.transaction(async (session) => {
      const result = await Course.bulkWrite(
        courses.map((course) => ({
          updateOne: { filter: { code: course.code }, update: { $set: course }, upsert: true },
        })),
        { session, ordered: true },
      );
      return { total: courses.length, created: result.upsertedCount, updated: result.matchedCount };
    });
  } catch (error) {
    if (error.code === 11000)
      throw new AppError(
        409,
        'The catalogue changed during import. No courses were imported; retry the file',
      );
    throw error;
  }
}
