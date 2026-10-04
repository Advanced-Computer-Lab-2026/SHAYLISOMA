import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { Slot } from '../models/Slot.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';
import { validateScheduleSlots } from './scheduleValidation.js';

export const slotPopulation = [
  { path: 'course', select: 'code name creditHours lectureHours tutorialHours labHours' },
  { path: 'offering', select: 'course term isPublished eligibleGroups instructors' },
];

export async function loadTemplateSlots(template, session) {
  const slots = await Slot.find({ _id: { $in: template.slots } })
    .populate(slotPopulation)
    .session(session);
  if (slots.length !== template.slots.length)
    throw new AppError(404, 'A selected slot no longer exists');
  validateScheduleSlots(slots, { ...template, complete: template.isPublished });
  return slots;
}

// Touch source documents inside the transaction so simultaneous slot/offering edits
// cannot invalidate a template between validation and saving/assignment.
export async function lockSlotSources(slots, session) {
  const offeringIds = [...new Set(slots.map((s) => String(s.offering._id)))];
  await CourseOffering.updateMany(
    { _id: { $in: offeringIds }, isPublished: true },
    { $inc: { __v: 1 } },
    { session },
  );
  await Slot.updateMany(
    { _id: { $in: slots.map((s) => s._id) } },
    { $inc: { __v: 1 } },
    { session },
  );
}

export function listTemplates(query) {
  const { term, major, semester } = query;
  return paginate(
    ScheduleTemplate,
    {
      ...(term && { term }),
      ...(major && { major }),
      ...(semester && { semester }),
    },
    { query, populate: { path: 'term', select: 'season academicYear isCurrent' } },
  );
}

export async function getTemplate(id) {
  const template = await ScheduleTemplate.findById(id)
    .populate('term', 'season academicYear isCurrent')
    .populate({ path: 'slots', populate: slotPopulation });
  if (!template) throw new AppError(404, 'Schedule template not found');
  return template;
}

export async function templateOptions(query) {
  const terms = await AcademicTerm.find()
    .select('season academicYear isCurrent')
    .sort({ startDate: -1 });
  if (!query.term) return { terms, slots: [] };
  const offerings = await CourseOffering.find({
    term: query.term,
    isPublished: true,
    ...(query.major &&
      query.semester && {
        eligibleGroups: { $elemMatch: { major: query.major, semester: query.semester } },
      }),
  }).select('_id');
  const slots = await Slot.find({ offering: { $in: offerings.map((o) => o._id) } })
    .populate(slotPopulation)
    .sort({ course: 1, type: 1, groupNumber: 1 });
  return { terms, slots };
}

async function saveTemplate(id, input, publication) {
  try {
    return await ScheduleTemplate.db.transaction(async (session) => {
      const existing = id ? await ScheduleTemplate.findById(id).session(session) : null;
      if (id && !existing) throw new AppError(404, 'Schedule template not found');
      const next = { ...(existing?.toObject() ?? { isPublished: false }), ...input };
      // Keep the identity of groups referenced by processed schedules stable.
      if (
        existing &&
        ['term', 'major', 'semester', 'groupNumber'].some(
          (key) => String(next[key]) !== String(existing[key]),
        ) &&
        (await StudentSchedule.exists({ template: id }).session(session))
      ) {
        throw new AppError(
          409,
          'This group has student assignments. Create a new group instead of changing its identity',
        );
      }
      if (publication !== undefined) next.isPublished = publication;
      if (!(await AcademicTerm.exists({ _id: next.term }).session(session)))
        throw new AppError(404, 'Academic term not found');
      const slots = await loadTemplateSlots(next, session);
      await lockSlotSources(slots, session);
      if (!id) return (await ScheduleTemplate.create([next], { session }))[0];
      const updated = await ScheduleTemplate.findOneAndUpdate(
        { _id: id, __v: existing.__v },
        {
          $set: { ...input, ...(publication !== undefined && { isPublished: publication }) },
          $inc: { __v: 1 },
        },
        { returnDocument: 'after', runValidators: true, session },
      );
      if (!updated) throw new AppError(409, 'The template changed. Reload it and try again');
      return updated;
    });
  } catch (error) {
    if (error.code === 11000)
      throw new AppError(409, 'A template already exists for this term, major, semester and group');
    throw error;
  }
}

// REQ-28, REQ-29: existing processed schedules are snapshots; reassignment is explicit.
export const createTemplate = (input) => saveTemplate(null, input);
export const updateTemplate = (id, input) => saveTemplate(id, input);
export const publishTemplate = (id) => saveTemplate(id, {}, true);
export const unpublishTemplate = (id) => saveTemplate(id, {}, false);
