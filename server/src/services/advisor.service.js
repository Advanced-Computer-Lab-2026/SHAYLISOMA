import { ROLES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';

const ADVISOR_FIELDS = '_id fullName email isActive advisorProfile';

// REQ-11: this membership list is separate from the student directory's advisor filter.
export function listAdvisors(query) {
  return paginate(
    User,
    { role: ROLES.ADVISOR, 'advisorProfile.isInAdvisingSystem': true },
    { query, select: ADVISOR_FIELDS },
  );
}

// REQ-12: the students who would lose their advisor, so the Coordinator can reassign them.
async function findAssignedStudents(advisorId) {
  const students = await User.find({
    role: ROLES.STUDENT,
    'studentProfile.assignedAdvisor': advisorId,
  })
    .sort({ fullName: 1, _id: 1 })
    .select('_id fullName studentProfile.studentId');
  return students.map((student) => ({
    _id: student._id,
    fullName: student.fullName,
    studentId: student.studentProfile?.studentId ?? null,
  }));
}

export async function lookupAdvisor(email) {
  const advisor = await User.findOne({ email, role: ROLES.ADVISOR }).select(ADVISOR_FIELDS);
  if (!advisor) {
    throw new AppError(404, 'No advisor account uses this email. Check the email and try again', [
      { field: 'email', message: 'Enter the GUC email of an existing advisor account' },
    ]);
  }
  const assignedStudents = advisor.advisorProfile?.isInAdvisingSystem
    ? await findAssignedStudents(advisor._id)
    : [];
  return { ...advisor.toJSON(), assignedStudents };
}

// REQ-11: a conditional update prevents duplicate adds from overwriting the membership date.
// A deactivated account can't act as an advisor (REQ-10), so it can't join the system either.
export async function addAdvisor(id) {
  const advisor = await User.findOneAndUpdate(
    {
      _id: id,
      role: ROLES.ADVISOR,
      isActive: true,
      'advisorProfile.isInAdvisingSystem': { $ne: true },
    },
    {
      $set: {
        'advisorProfile.isInAdvisingSystem': true,
        'advisorProfile.addedAt': new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).select(ADVISOR_FIELDS);
  if (advisor) return advisor;

  const existing = await User.findOne({ _id: id, role: ROLES.ADVISOR }).select(
    '_id isActive advisorProfile',
  );
  if (!existing) throw new AppError(404, 'Advisor account not found');
  if (existing.advisorProfile?.isInAdvisingSystem) {
    throw new AppError(
      409,
      'This advisor is already in the advising system. Refresh the advisor list',
    );
  }
  throw new AppError(
    409,
    'This advisor account is deactivated. An administrator must reactivate it before it can be added',
  );
}

/**
 * REQ-12: a removed advisor can no longer act, so their students become unassigned and wait for
 * the Coordinator to reassign them (REQ-14). Their history keeps the assignment: the open entry is
 * closed at the removal time, and a legacy assignment without an entry gets a closed one.
 */
export async function unassignStudents(advisorId, at = new Date()) {
  const assigned = { role: ROLES.STUDENT, 'studentProfile.assignedAdvisor': advisorId };
  await User.updateMany(
    {
      ...assigned,
      'studentProfile.advisorHistory': { $not: { $elemMatch: { to: null } } },
    },
    { $push: { 'studentProfile.advisorHistory': { advisor: advisorId, from: null, to: at } } },
  );
  await User.updateMany(
    assigned,
    {
      $set: {
        'studentProfile.assignedAdvisor': null,
        'studentProfile.advisorHistory.$[open].to': at,
      },
    },
    { arrayFilters: [{ 'open.to': null }] },
  );
}

// REQ-12: remove membership without deleting the account or past actions.
export async function removeAdvisor(id) {
  const removedAt = new Date();
  const advisor = await User.findOneAndUpdate(
    { _id: id, role: ROLES.ADVISOR, 'advisorProfile.isInAdvisingSystem': true },
    {
      $set: {
        'advisorProfile.isInAdvisingSystem': false,
        'advisorProfile.removedAt': removedAt,
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).select(ADVISOR_FIELDS);
  if (advisor) {
    try {
      await unassignStudents(id, removedAt);
    } catch (error) {
      // Never leave a removed advisor with students: undo the removal so the Coordinator can retry
      await User.updateOne(
        { _id: id },
        {
          $set: { 'advisorProfile.isInAdvisingSystem': true },
          $unset: { 'advisorProfile.removedAt': 1 },
        },
      );
      throw error;
    }
    return advisor;
  }

  const existing = await User.findOne({ _id: id, role: ROLES.ADVISOR }).select('_id');
  if (!existing) throw new AppError(404, 'Advisor account not found');
  throw new AppError(409, 'This advisor is not in the advising system. Refresh the advisor list');
}
