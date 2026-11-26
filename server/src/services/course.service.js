import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { CourseResult } from '../models/CourseResult.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';

// REQ-21: user-approved policy — block deletion while references exist.
export async function deleteCourse(id) {
  return Course.db.transaction(async (session) => {
    // Acquire the course write before checking links; any rejection rolls this back.
    const course = await Course.findOneAndDelete({ _id: id }, { session });
    if (!course) throw new AppError(404, 'Course not found');
    const references = [
      [CourseOffering, { course: id }, 'course offerings'],
      [Slot, { course: id }, 'lecture, tutorial, or lab slots'],
      [StudentSchedule, { 'items.course': id }, 'student schedules'],
      [CourseResult, { course: id }, 'academic results'],
      [Course, { prerequisites: course.code }, 'another course’s prerequisites'],
    ];
    // MongoDB transactions require sequential operations on a session.
    for (const [Model, filter, label] of references) {
      if (await Model.exists(filter).session(session)) {
        throw new AppError(
          409,
          `Cannot delete ${course.code}: it is used in ${label}. Resolve those references before deleting this course`,
        );
      }
    }
    return { _id: course._id };
  });
}

// REQ-19
export function listCourses(query) {
  // The catalogue's search box matches the course code or name
  const filter = searchFilter(query.search, ['code', 'name']);
  return paginate(Course, filter, { query: { ...query, sort: 'code' }, sortable: ['code'] });
}

// REQ-19
export async function getCourse(id) {
  const course = await Course.findById(id);
  if (!course) throw new AppError(404, 'Course not found');
  return course;
}

// REQ-18/20/128: prerequisites must be catalogue courses (or courses in the same import file),
// and a course can never be its own prerequisite. Returns field errors; empty when valid.
export async function prerequisiteErrors(courses, session = null) {
  const wanted = [...new Set(courses.flatMap((course) => course.prerequisites ?? []))];
  const existing = new Set(
    wanted.length ? await Course.distinct('code', { code: { $in: wanted } }).session(session) : [],
  );
  const incoming = new Set(courses.map((course) => course.code));
  const errors = [];
  for (const { code, prerequisites = [], field = 'prerequisites' } of courses) {
    if (prerequisites.includes(code))
      errors.push({ field, message: `${code} cannot be its own prerequisite` });
    const unknown = prerequisites.filter((p) => !existing.has(p) && !incoming.has(p));
    if (unknown.length)
      errors.push({
        field,
        message: `${unknown.join(', ')} ${unknown.length > 1 ? 'are' : 'is'} not in the course catalogue`,
      });
  }
  if (wanted.length && !errors.length) {
    // Prerequisites must not loop back (A needs B, B needs A): no one could ever take either
    const catalogue = await Course.find({ code: { $nin: [...incoming] } })
      .select('code prerequisites')
      .session(session)
      .lean();
    errors.push(...prerequisiteLoops(courses, catalogue));
  }
  return errors;
}

/** Pure: the courses whose prerequisites lead back to themselves, as field errors. */
export function prerequisiteLoops(courses, catalogue = []) {
  const graph = new Map(catalogue.map((course) => [course.code, course.prerequisites ?? []]));
  for (const course of courses) graph.set(course.code, course.prerequisites ?? []);
  const errors = [];
  for (const { code, field = 'prerequisites' } of courses) {
    // depth-first search from the course's prerequisites, keeping the path for the message
    const stack = (graph.get(code) ?? []).map((next) => [next, [code, next]]);
    const seen = new Set();
    while (stack.length) {
      const [current, path] = stack.pop();
      if (current === code) {
        errors.push({ field, message: `Prerequisites can't loop: ${path.join(' → ')}` });
        break;
      }
      if (seen.has(current)) continue;
      seen.add(current);
      for (const next of graph.get(current) ?? []) stack.push([next, [...path, next]]);
    }
  }
  return errors;
}

async function assertPrerequisites(code, prerequisites, session) {
  const errors = await prerequisiteErrors([{ code, prerequisites }], session);
  if (errors.length) throw new AppError(400, 'Please fix the highlighted fields', errors);
}

// REQ-18: the unique code index protects against simultaneous duplicate submissions.
export async function createCourse(input) {
  await assertPrerequisites(input.code, input.prerequisites);
  try {
    return await Course.create(input);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'A course with this code already exists', [
        { field: 'code', message: 'Use a different course code' },
      ]);
    }
    throw error;
  }
}

// REQ-20: prerequisite references store codes, so renaming must preserve those links.
export async function updateCourse(id, input) {
  try {
    return await Course.db.transaction(async (session) => {
      const previous = await Course.findById(id).session(session);
      if (!previous) throw new AppError(404, 'Course not found');
      if (input.prerequisites || input.code) {
        await assertPrerequisites(
          input.code ?? previous.code,
          input.prerequisites ?? previous.prerequisites,
          session,
        );
      }
      const course = await Course.findOneAndUpdate(
        { _id: id },
        { $set: input },
        { returnDocument: 'after', runValidators: true, session },
      );
      if (!course) throw new AppError(404, 'Course not found');
      if (course.code !== previous.code) {
        await Course.updateMany(
          { prerequisites: previous.code },
          { $set: { 'prerequisites.$[code]': course.code } },
          { arrayFilters: [{ code: previous.code }], session },
        );
      }
      return course;
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'A course with this code already exists', [
        { field: 'code', message: 'Use a different course code' },
      ]);
    }
    throw error;
  }
}
