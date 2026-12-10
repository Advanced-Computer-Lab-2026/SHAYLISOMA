import { AcademicTerm } from '../models/AcademicTerm.js';
import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { ROLES, STUDENT_TYPES, SCHEDULE_SOURCES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { EnrollmentCapacityError, observeCapacityFailure } from './enrollmentDemand.service.js';
import { loadTemplateSlots, lockSlotSources } from './scheduleTemplate.service.js';
import { scheduleItems } from './scheduleValidation.js';
import { recomputeWorkflowStatus } from './workflow.service.js';
import { publishNotificationEvent } from './notificationPublisher.service.js';

// REQ-30: all seat moves, the processed record and workflow status commit together.
export async function assignTemplate({ studentId, templateId }) {
  let demandContext;
  try {
    return await StudentSchedule.db.transaction(async (session) => {
      const student = await User.findOne({ _id: studentId, role: ROLES.STUDENT }).session(session);
      if (!student) throw new AppError(404, 'Student not found');
      const profile = student.studentProfile;
      if (profile.studentType !== STUDENT_TYPES.NORMAL)
        throw new AppError(409, 'Only Normal Students can be assigned a standard schedule');
      if (!student.isActive)
        throw new AppError(409, 'Activate this student before assigning a schedule');
      const template = await ScheduleTemplate.findById(templateId).session(session);
      if (!template) throw new AppError(404, 'Schedule template not found');
      if (!template.isPublished)
        throw new AppError(409, 'Publish the schedule template before assigning it');
      if (profile.major !== template.major || profile.currentSemester !== template.semester)
        throw new AppError(409, 'Choose a group matching the student’s major and current semester');
      const term = await AcademicTerm.findOne({ _id: template.term, isCurrent: true }).session(
        session,
      );
      if (!term) throw new AppError(409, 'Assignments must use the current academic term');
      const slots = await loadTemplateSlots(template.toObject(), session);
      await lockSlotSources(slots, session);
      // Serialize publication/edits with assignments, including same-template reassignment.
      await ScheduleTemplate.updateOne(
        { _id: template._id, isPublished: true },
        { $inc: { __v: 1 } },
        { session },
      );
      const existing = await StudentSchedule.findOne({
        student: studentId,
        term: term._id,
      }).session(session);
      const previousIds = new Set(existing?.items.flatMap((i) => i.slots.map(String)) ?? []);
      const nextIds = new Set(slots.map((s) => String(s._id)));
      for (const id of previousIds) {
        if (nextIds.has(id)) continue;
        const removed = await Slot.updateOne(
          { _id: id, assignedCount: { $gt: 0 } },
          { $inc: { assignedCount: -1 } },
          { session },
        );
        if (removed.modifiedCount !== 1)
          throw new AppError(
            409,
            'The previous seat counts need reconciliation. Contact the Administrator',
          );
      }
      for (const id of nextIds) {
        if (previousIds.has(id)) continue;
        const seat = await Slot.findOneAndUpdate(
          { _id: id, $expr: { $lt: ['$assignedCount', '$capacity'] } },
          { $inc: { assignedCount: 1 } },
          { returnDocument: 'after', session },
        );
        if (!seat) {
          const full = await Slot.findById(id).populate('course', 'code').session(session);
          demandContext = {
            heldSlotIds: previousIds,
            student: studentId,
            term: term._id,
            source: SCHEDULE_SOURCES.TEMPLATE,
            version: existing?.version ?? 0,
          };
          throw new EnrollmentCapacityError(
            full
              ? `${full.course?.code ?? 'A course'} ${full.type.toLowerCase()} group ${full.groupNumber} is full. Choose another group`
              : 'This group has a full slot. Choose another group',
            slots.filter((slot) => String(slot._id) === id),
          );
        }
      }
      const record = {
        student: studentId,
        term: term._id,
        source: SCHEDULE_SOURCES.TEMPLATE,
        template: template._id,
        items: scheduleItems(slots),
        processedAt: new Date(),
      };
      const schedule = existing
        ? await StudentSchedule.findOneAndUpdate(
            { _id: existing._id, version: existing.version },
            { $set: record, $inc: { version: 1 } },
            { returnDocument: 'after', runValidators: true, session },
          )
        : (await StudentSchedule.create([record], { session }))[0];
      if (!schedule) throw new AppError(409, 'This schedule changed. Reload and try again');
      await recomputeWorkflowStatus(studentId, session);
      // REQ-117: notify only after the persisted assignment and seat reservation succeed.
      await publishNotificationEvent(
        {
          type: 'SCHEDULE_PROCESSED',
          studentId: String(studentId),
          resourceId: String(schedule._id),
          transitionId: String(schedule.version),
        },
        { session },
      );
      return {
        _id: schedule._id,
        template: schedule.template,
        version: schedule.version,
        processedAt: schedule.processedAt,
      };
    });
  } catch (error) {
    if (error instanceof EnrollmentCapacityError) {
      await observeCapacityFailure({ ...demandContext, slots: error.slots });
    }
    if (error.code === 11000)
      throw new AppError(409, 'The student’s schedule changed. Reload and try again');
    throw error;
  }
}
