import bcrypt from 'bcryptjs';
import { ScheduleTemplate } from '../../models/ScheduleTemplate.js';
import { StudentSchedule } from '../../models/StudentSchedule.js';
import { Slot } from '../../models/Slot.js';
import { User } from '../../models/User.js';
import {
  ROLES,
  STUDENT_TYPES,
  SCHEDULE_SOURCES,
  ADVISING_WORKFLOW_STATUSES,
} from '../../constants/enums.js';
import { scheduleItems } from '../../services/scheduleValidation.js';
import { assignTemplate } from '../../services/scheduleAssignment.service.js';
import { recomputeWorkflowStatus } from '../../services/workflow.service.js';
import { proposeAdvisingSlots } from '../../services/advisingSchedule.service.js';

// REQ-28–31: uses Person 6's exact study-group mapping, including shared lectures.
export const scheduleTemplatesSeeder = {
  name: 'Schedule templates and student schedules',
  async run(context) {
    if (!context.term || !context.studyGroups)
      throw new Error('Seed terms and offerings before templates');
    const slots = await Slot.find().populate('offering', 'isPublished').lean();
    const publishedIds = new Set(
      slots.filter((s) => s.offering.isPublished).map((s) => String(s._id)),
    );
    const templates = await ScheduleTemplate.insertMany(
      context.studyGroups
        .map(({ slotIds, ...group }) => ({
          ...group,
          term: context.term._id,
          slots: slotIds.filter((id) => publishedIds.has(String(id))),
          isPublished: true,
        }))
        .filter((group) => group.slots.length),
    );

    // Ten Normal Students with identical subjects split across two study groups.
    const extraCount = 10;
    const passwordHash = await bcrypt.hash(context.password, 10);
    await User.create(
      Array.from({ length: extraCount }, (_, i) => ({
        fullName: [
          'Rana Hassan',
          'Mostafa Kamal',
          'Ahmed Sami',
          'Nada Adel',
          'Hassan Ali',
          'Mariam Tarek',
          'Karim Hany',
          'Salma Mahmoud',
          'Yara Khaled',
          'Omar Amin',
        ][i],
        email: `schedule.student${i + 1}.demo@student.guc.edu.eg`,
        passwordHash,
        role: ROLES.STUDENT,
        studentProfile: {
          studentId: `65-${5101 + i}`,
          studentType: STUDENT_TYPES.NORMAL,
          major: 'CS',
          currentSemester: 5,
        },
      })),
    );
    const normal = await User.find({
      role: ROLES.STUDENT,
      'studentProfile.studentType': STUDENT_TYPES.NORMAL,
    }).sort({ email: 1 });
    // REQ-6: swap requests arrive in Sprint 2, so nothing can derive the Swap statuses yet.
    // Assigning a schedule recomputes the status, so remember the seeded Swap examples first.
    const swapExamples = normal
      .filter((student) => student.studentProfile.workflowStatus?.startsWith('SWAP_'))
      .map(({ _id, studentProfile: { workflowStatus, blockingStep } }) => ({
        _id,
        workflowStatus,
        blockingStep,
      }));
    let assigned = 0;
    for (const student of normal) {
      const matching = templates
        .filter(
          (t) =>
            t.major === student.studentProfile.major &&
            t.semester === student.studentProfile.currentSemester,
        )
        .sort((a, b) => a.groupNumber - b.groupNumber || a.tutorialNumber - b.tutorialNumber);
      if (student.isActive && matching.length) {
        // Alternate Group 1 · Tutorial 1 and Group 2 · Tutorial 1, so the demo students sit in both
        // groups; the other tutorials stay free for swaps and reassignments.
        const firstTutorials = matching.filter((t) => t.tutorialNumber === 1);
        const pool = firstTutorials.length ? firstTutorials : matching;
        await assignTemplate({
          studentId: String(student._id),
          templateId: String(pool[assigned % Math.min(2, pool.length)]._id),
        });
        assigned += 1;
      } else await recomputeWorkflowStatus(student._id);
    }
    for (const { _id, workflowStatus, blockingStep } of swapExamples) {
      await User.updateOne(
        { _id },
        {
          $set: {
            'studentProfile.workflowStatus': workflowStatus,
            'studentProfile.blockingStep': blockingStep ?? null,
          },
        },
      );
    }

    // Read-only fixtures for REQ-31; draft editing and review actions remain Sprint 2.
    // Complete drafts are built by the advising rules themselves (mandatory courses first, then
    // the semester's courses within prerequisites, clashes, seats and the credit limit), so an
    // advisor can open and re-save any of them (REQ-58/61). A Draft stays deliberately
    // incomplete (one slot, the advisor is still building it); Draft and Reopened are both hidden
    // from the student (REQ-31).
    const advising = await User.find({
      role: ROLES.STUDENT,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
    });
    let advisingCount = 0;
    for (const student of advising) {
      const profile = student.studentProfile;
      if (profile.workflowStatus === ADVISING_WORKFLOW_STATUSES.NOT_STARTED) continue;
      const inProgress = profile.workflowStatus === ADVISING_WORKFLOW_STATUSES.DRAFT;
      const proposal = await proposeAdvisingSlots(student._id);
      const selected = inProgress ? proposal.slice(0, 1) : proposal;
      if (!selected.length) continue;
      await StudentSchedule.db.transaction(async (session) => {
        for (const slot of selected) {
          const updated = await Slot.findOneAndUpdate(
            { _id: slot._id, $expr: { $lt: ['$assignedCount', '$capacity'] } },
            { $inc: { assignedCount: 1 } },
            { returnDocument: 'after', session },
          );
          if (!updated) throw new Error('Seeded advising schedule exceeds slot capacity');
        }
        await StudentSchedule.create(
          [
            {
              student: student._id,
              term: context.term._id,
              source: SCHEDULE_SOURCES.ADVISING,
              items: scheduleItems(selected),
              processedAt:
                profile.workflowStatus === ADVISING_WORKFLOW_STATUSES.PROCESSED ? new Date() : null,
            },
          ],
          { session },
        );
      });
      advisingCount += 1;
    }
    return `${templates.length} published templates, ${assigned} standard schedules, ${advisingCount} advising fixtures`;
  },
};
