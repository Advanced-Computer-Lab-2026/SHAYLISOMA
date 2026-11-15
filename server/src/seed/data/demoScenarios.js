// Demo scenarios: the Sprint 2 records behind the demo accounts, so no page opens empty.
// Every record is created through the same services the app uses (never written by hand), so
// seats, versions, workflow statuses, history and notifications all agree with the rules.
// A scenario that the rules refuse is skipped and named in the summary instead of failing the
// whole seed.
import { ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { StudentSchedule } from '../../models/StudentSchedule.js';
import { User } from '../../models/User.js';
import {
  createAdvisingDraft,
  getAdvisingScheduleOptions,
  proposeAdvisingSlots,
  saveAdvisingSchedule,
} from '../../services/advisingSchedule.service.js';
import {
  markReadyForReview,
  processSchedule,
} from '../../services/advisingScheduleActions.service.js';
import {
  createExtraHoursRequest,
  getExtraHoursOptions,
} from '../../services/extraHours.service.js';
import { decideExtraHoursRequest } from '../../services/extraHoursReview.service.js';
import {
  createSlotChangeRequest,
  getSubmissionOptions,
  withdrawSlotChangeRequest,
} from '../../services/slotChangeRequest.service.js';
import {
  completeSwapRequest,
  submitSwapRequest,
  withdrawSwapRequest,
} from '../../services/swap.service.js';

const fresh = (id) => User.findById(id);
const scheduleOf = (studentId, termId) =>
  StudentSchedule.findOne({ student: studentId, term: termId });

export const demoScenariosSeeder = {
  name: 'Demo scenarios',

  async run(context) {
    const { coordinator, demoStudents } = context.users;
    const term = context.term;
    const done = [];
    const skipped = [];
    const scenario = async (name, action) => {
      try {
        await action();
        done.push(name);
      } catch (error) {
        skipped.push(`${name} (${error.message})`);
      }
    };
    const named = (fullName) => demoStudents.find((student) => student.fullName === fullName);
    const advisorOf = async (student) =>
      fresh((await fresh(student._id)).studentProfile.assignedAdvisor);

    // An advisor builds a student's schedule from the proposal and sends it for review
    const buildAndSend = async (student) => {
      const advisor = await advisorOf(student);
      await createAdvisingDraft(student._id, advisor);
      const proposal = await proposeAdvisingSlots(student._id);
      const { mandatoryCourses } = await getAdvisingScheduleOptions(student._id, advisor);
      const proposed = new Set(proposal.map((slot) => String(slot.course?._id ?? slot.course)));
      const draft = await scheduleOf(student._id, term._id);
      await saveAdvisingSchedule(student._id, advisor, {
        slotIds: proposal.map((slot) => String(slot._id)),
        courseIds: (mandatoryCourses ?? [])
          .map((entry) => String(entry.course?._id))
          .filter((id) => proposed.has(id)),
        bachelorProject: null,
        version: draft.version,
      });
      const saved = await scheduleOf(student._id, term._id);
      await markReadyForReview(student._id, advisor, { version: saved.version });
    };
    // A student asks to move one of their classes (not the lecture when there is a choice)
    const askForSlotChange = async (student, note) => {
      const viewer = await fresh(student._id);
      const options = await getSubmissionOptions(viewer);
      if (!options.canSubmit) throw new Error(options.reason);
      const slot =
        options.slots.find((candidate) => candidate.type !== 'LECTURE') ?? options.slots[0];
      return createSlotChangeRequest(viewer, { originalSlot: slot._id, preferenceNote: note });
    };

    // 1. The "Advising Student" demo login: her advisor built the schedule and sent it, so her
    //    home, schedule and registered courses all have something to act on. She already asked
    //    for one change and took it back, so her request history is not empty either
    const farida = named('Farida Samir');
    if (farida) {
      await scenario('Farida: schedule ready for her review', () => buildAndSend(farida));
      await scenario('Farida: a withdrawn slot-change request', async () => {
        const request = await askForSlotChange(farida, 'Could this be on a morning instead?');
        await withdrawSlotChangeRequest(await fresh(farida._id), request._id);
      });
    }

    // The "Advisor" demo login (Mona Hassan): one of her students has reviewed the schedule
    // and asked for a change, so her slot-change list has a request to decide
    const reem = named('Reem Sami');
    if (reem) {
      await scenario(
        'Reem: schedule sent, then a slot-change request for her advisor',
        async () => {
          await buildAndSend(reem);
          await askForSlotChange(reem, 'I have a lab job on that day. Another group, please.');
        },
      );
    }

    // 2. Slot-change requests waiting for an advisor (the staff list and its comparison view)
    for (const [fullName, note] of [
      ['Mostafa Adel', 'I work on Tuesday mornings. A later group would help.'],
    ]) {
      const student = named(fullName);
      if (!student) continue;
      await scenario(`${fullName}: pending slot-change request`, () =>
        askForSlotChange(student, note),
      );
    }

    // 3. Extra-hours requests: one waiting for the coordinator, one approved and waiting for the
    //    student to choose how to pay
    const extraHours = async (student, approve) => {
      const advisor = await advisorOf(student);
      // this service looks the student up by university ID, not by record id
      const universityId = student.studentProfile.studentId;
      const options = await getExtraHoursOptions(advisor, universityId);
      const course = options.courses[0];
      if (!course) throw new Error('no course to request extra hours for');
      const request = await createExtraHoursRequest(advisor, {
        studentId: universityId,
        isGraduatingWithinOneYear: true,
        courses: [{ course: String(course._id), requestedHours: Math.min(2, course.creditHours) }],
      });
      if (approve)
        await decideExtraHoursRequest(await fresh(coordinator._id), request._id, {
          decision: 'APPROVED',
          responseNote: 'Approved: the student graduates within one year.',
        });
    };
    // Probation students can't get extra hours, so the two requests go to the first advising
    // students in good standing whose draft the rules accept
    const candidates = await User.find({
      role: ROLES.STUDENT,
      isActive: true,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
      'studentProfile.academicStanding': 'GOOD_STANDING',
      'studentProfile.assignedAdvisor': { $ne: null },
    });
    const wanted = [
      ['extra-hours request waiting for the coordinator', false],
      ['extra hours approved, waiting for a payment choice', true],
    ];
    for (const candidate of candidates) {
      if (!wanted.length) break;
      const [label, approve] = wanted[0];
      try {
        await extraHours(candidate, approve);
        done.push(`${candidate.fullName}: ${label}`);
        wanted.shift();
      } catch {
        // no draft yet, already processed, or nothing to request: try the next student
      }
    }
    for (const [label] of wanted) skipped.push(`${label} (no eligible student)`);

    // 4. A schedule processed by its advisor (schedule history, processed schedule download)
    const ready = await User.findOne({
      role: ROLES.STUDENT,
      'studentProfile.workflowStatus': 'READY_TO_PROCESS',
    });
    if (ready) {
      await scenario(`${ready.fullName}: schedule processed`, async () => {
        const schedule = await scheduleOf(ready._id, term._id);
        await processSchedule(ready._id, await advisorOf(ready), { version: schedule.version });
      });
    }

    // 5. The "Normal Student" demo login: classmates in other tutorials ask for his, so his
    //    swaps page lists students he can swap with
    const ali = named('Ali Hamdy');
    const aliSchedule = ali && (await scheduleOf(ali._id, term._id));
    if (aliSchedule?.template) {
      const classmates = await User.find({
        role: ROLES.STUDENT,
        _id: { $ne: ali._id },
        'studentProfile.studentType': STUDENT_TYPES.NORMAL,
        isActive: true,
      });
      let posted = 0;
      for (const classmate of classmates) {
        if (posted === 2) break;
        try {
          await submitSwapRequest(classmate, { desiredGroupIds: [String(aliSchedule.template)] });
          posted += 1;
        } catch {
          // not in an eligible tutorial, or already has an open request: try the next classmate
        }
      }
      if (posted) done.push(`${posted} swap request(s) for Ali's tutorial`);
      else skipped.push("swap requests for Ali's tutorial (no eligible classmate)");
    }

    // 6. One demo login per swap state (REQ-35 to REQ-39), in the two CS semester-5 tutorials
    const byEmail = (name) =>
      User.findOne({ email: `schedule.${name}.demo@student.guc.edu.eg`, isActive: true });
    const templateOf = async (student) =>
      String((await scheduleOf(student._id, term._id)).template);
    //    Rana has her own open request waiting for a classmate (REQ-38, REQ-39)
    await scenario('Rana Hassan: an open swap request', async () => {
      const [rana, yara] = [await byEmail('student1'), await byEmail('student9')];
      if (!rana || !yara) throw new Error('students not seeded');
      await submitSwapRequest(rana, { desiredGroupIds: [await templateOf(yara)] });
    });
    //    Nada posted, Omar completed it: both now sit in each other's tutorial (REQ-37)
    await scenario('Nada Adel and Omar Amin: a completed swap', async () => {
      const [nada, omar] = [await byEmail('student4'), await byEmail('student10')];
      if (!nada || !omar) throw new Error('students not seeded');
      const request = await submitSwapRequest(nada, {
        desiredGroupIds: [await templateOf(omar)],
      });
      await completeSwapRequest(await fresh(omar._id), request._id);
    });
    //    Mostafa posted a request and withdrew it (REQ-39)
    await scenario('Mostafa Kamal: a withdrawn swap request', async () => {
      const [mostafa, yara] = [await byEmail('student2'), await byEmail('student9')];
      if (!mostafa || !yara) throw new Error('students not seeded');
      const request = await submitSwapRequest(mostafa, {
        desiredGroupIds: [await templateOf(yara)],
      });
      await withdrawSwapRequest(await fresh(mostafa._id), request._id);
    });

    return `${done.length} scenarios${skipped.length ? `; skipped: ${skipped.join('; ')}` : ''}`;
  },
};
