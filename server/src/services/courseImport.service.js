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

// REQ-128: how each column is named in error messages ("Row 4: credit hours must be a number")
const columnLabels = {
  code: 'code',
  name: 'name',
  creditHours: 'credit hours',
  lectureHours: 'lecture hours',
  tutorialHours: 'tutorial hours',
  labHours: 'lab hours',
  type: 'type',
  faculty: 'faculty',
  majors: 'major',
  recommendedSemester: 'recommended semester',
  offeringSeasons: 'offering season',
  prerequisites: 'prerequisite',
};

const orList = (options) =>
  options.length > 1 ? `${options.slice(0, -1).join(', ')} or ${options.at(-1)}` : options[0];

// Turns a zod issue into plain words instead of the validator's text
function describeIssue(issue, raw) {
  const [column, index] = issue.path;
  const label = columnLabels[column] ?? column;
  const value = index === undefined ? raw[column] : raw[column]?.[index];
  switch (issue.code) {
    case 'invalid_type':
      if (issue.expected === 'int') return `${label} must be a whole number`;
      if (issue.expected === 'number' && value) return `${label} must be a number`;
      return `${label} is required`;
    case 'invalid_value':
      return `${label} must be ${orList(issue.values)}`;
    case 'invalid_format':
      return column === 'prerequisites'
        ? `prerequisite "${value}" must be a course code like CSEN 301`
        : `${label} must be a course code like CSEN 301`;
    case 'too_small':
      if (issue.origin === 'array') return `at least one ${label} is required`;
      if (issue.origin === 'string') return `${label} is required`;
      if (column === 'recommendedSemester') return `${label} must be 1–10`;
      return `${label} cannot be negative`;
    case 'too_big':
      if (column === 'recommendedSemester') return `${label} must be 1–10`;
      return `${label} must be at most ${issue.maximum}`;
    default:
      return `${label} is not valid`;
  }
}

// REQ-128: validate every row before starting database writes. Returns [{ row, course }].
function parseRows(buffer) {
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
        message: `Line ${error.lines ?? '?'}: the CSV is malformed. Check quotes and separators`,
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
      errors.push({
        field: `row ${row}`,
        message: `Row ${row}: the number of values does not match the header`,
      });
      continue;
    }
    const raw = Object.fromEntries(headers.map((header, index) => [header, record[index]]));
    const input = { ...raw };
    for (const column of numberColumns) {
      if (column in input) input[column] = input[column] === '' ? NaN : Number(input[column]);
    }
    for (const column of listColumns) {
      input[column] = input[column] ? input[column].split(';').map((value) => value.trim()) : [];
      raw[column] = input[column];
    }
    // "core", "winter" and "cs" mean the same as CORE, WINTER and CS (codes are normalised too)
    if (typeof input.type === 'string') input.type = input.type.trim().toUpperCase();
    input.majors = input.majors.map((value) => value.toUpperCase());
    input.offeringSeasons = input.offeringSeasons.map((value) => value.toUpperCase());
    const result = createCourseSchema.safeParse(input);
    if (!result.success) {
      for (const issue of result.error.issues)
        errors.push({
          field: `row ${row}.${issue.path.join('.')}`,
          message: `Row ${row}: ${describeIssue(issue, raw)}`,
        });
      continue;
    }
    if (seen.has(result.data.code)) {
      errors.push({
        field: `row ${row}.code`,
        message: `Row ${row}: duplicate code ${result.data.code}; it first appears on row ${seen.get(result.data.code)}`,
      });
    }
    seen.set(result.data.code, row);
    // Preserve existing hours when optional columns are absent from the file.
    for (const column of componentHours) if (!headers.includes(column)) delete result.data[column];
    courses.push({ row, course: result.data });
  }
  if (errors.length)
    throw new AppError(400, 'Fix all CSV errors. No courses were imported', errors);
  return courses;
}

export function parseCourseCsv(buffer) {
  return parseRows(buffer).map(({ course }) => course);
}

// REQ-128: upsert by normalized code; roll back the whole file on any write failure.
export async function importCourses(buffer) {
  const rows = parseRows(buffer);
  const courses = rows.map(({ course }) => course);
  // REQ-128: a prerequisite must be in the catalogue already or elsewhere in this file
  const rowOf = new Map(rows.map(({ row }) => [`row ${row}.prerequisites`, row]));
  const errors = await prerequisiteErrors(
    rows.map(({ row, course }) => ({
      code: course.code,
      prerequisites: course.prerequisites,
      field: `row ${row}.prerequisites`,
    })),
  );
  if (errors.length)
    throw new AppError(
      400,
      'Fix all CSV errors. No courses were imported',
      errors.map(({ field, message }) => ({ field, message: `Row ${rowOf.get(field)}: ${message}` })),
    );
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
