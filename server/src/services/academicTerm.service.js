import { AcademicTerm } from '../models/AcademicTerm.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';
import { createAcademicTermSchema } from '../validators/academicTerm.validators.js';

export function listAcademicTerms(query) {
  // newest term first by its dates, not by when it was typed in
  // "winter", "2026" or "2026/2027" all find the term
  return paginate(AcademicTerm, searchFilter(query.search, ['season', 'academicYear']), {
    query: { ...query, sort: query.sort ?? '-startDate' },
    sortable: ['startDate'],
  });
}

// REQ-16: the model's unique index also protects simultaneous duplicate requests.
export async function createAcademicTerm(input) {
  try {
    return await AcademicTerm.create(input);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'This season already exists in that academic year', [
        { field: 'academicYear', message: 'Choose a different season or academic year' },
      ]);
    }
    throw error;
  }
}

// REQ-16/17: the current term is the one whose deadlines apply. Exactly one term is current,
// so switching unsets the old one in the same transaction.
export async function setCurrentAcademicTerm(id) {
  return AcademicTerm.db.transaction(async (session) => {
    const term = await AcademicTerm.findById(id).session(session);
    if (!term) throw new AppError(404, 'Academic term not found');
    await AcademicTerm.updateMany(
      { _id: { $ne: term._id }, isCurrent: true },
      { $set: { isCurrent: false } },
      { session },
    );
    term.isCurrent = true;
    return term.save({ session });
  });
}

// REQ-17
export async function updateAcademicTerm(id, input) {
  const existing = await AcademicTerm.findById(id);
  if (!existing) throw new AppError(404, 'Academic term not found');

  const merged = Object.fromEntries(
    Object.keys(createAcademicTermSchema.shape).map((field) => {
      const value = input[field] ?? existing[field];
      return [field, value instanceof Date ? value.toISOString() : value];
    }),
  );
  const result = createAcademicTermSchema.safeParse(merged);
  if (!result.success) {
    throw new AppError(
      400,
      'Please fix the highlighted fields',
      result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }

  try {
    // Recheck the version so concurrent partial edits cannot invalidate a date interval.
    const updated = await AcademicTerm.findOneAndUpdate(
      { _id: id, __v: existing.__v },
      { $set: input, $inc: { __v: 1 } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!updated) throw new AppError(409, 'This term changed. Reload the page and try again');
    return updated;
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'This season already exists in that academic year', [
        { field: 'academicYear', message: 'Choose a different season or academic year' },
      ]);
    }
    throw error;
  }
}
