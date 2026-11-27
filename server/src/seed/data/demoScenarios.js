// Demo scenarios: the Sprint 2 records behind the demo accounts, so no page opens empty.
// Every record is created through the same services the app uses (never written by hand), so
// seats, versions, workflow statuses, history and notifications all agree with the rules.
// A scenario that the rules refuse is skipped and named in the summary instead of failing the
// whole seed.
import { ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { StudentSchedule } from '../../models/StudentSchedule.js';
import { Course } from '../../models/Course.js';
import { User } from '../../models/User.js';
import { isOnProbation } from '../../services/advisingEligibility.service.js';
import { createPlan, decidePlan, submitPlan } from '../../services/graduationPlan.service.js';
import { EXTRA_HOURS_GRADUATION_REMAINING_COURSE } from './courseResults.js';
import { EXTRA_HOURS_GRADUATION_STUDENT_ID } from './users.js';
import {
  createAdvisingDraft,
  getAdvisingScheduleOptions,
  proposeAdvisingSlots,
  saveAdvisingSchedule,
} from '../../services/advisingSchedule.service.js';
import {
  markReadyForReview,
  processSchedule,
  reopenSchedule,
} from '../../services/advisingScheduleActions.service.js';
import {
  createExtraHoursRequest,
  getExtraHoursOptions,
} from '../../services/extraHours.service.js';
import {
  decideExtraHoursRequest,
  selectSettlementOption,
} from '../../services/extraHoursReview.service.js';
import { deferredChargeService } from '../../services/deferredCharge.service.js';
import { paymentService } from '../../services/payment.service.js';
import { moveAdvisingWorkflow } from '../../services/workflow.service.js';
import { UniversityInstallment } from '../../models/UniversityInstallment.js';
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
    const buildAndSend = async (student, send = true) => {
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
      if (!send) return; // left as a draft: the state in which extra hours can still be paid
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
      await scenario('Farida: probation fixture for REQ-83', async () => {
        const student = await fresh(farida._id);
        if (!isOnProbation(student.studentProfile))
          throw new Error('Farida must be on probation after transcript generation');
        await getExtraHoursOptions(await advisorOf(farida), student.studentProfile.studentId);
      });
      await scenario('Farida: a withdrawn slot-change request', async () => {
        const request = await askForSlotChange(farida, 'Could this be on a morning instead?');
        await withdrawSlotChangeRequest(await fresh(farida._id), request._id);
      });
    }

    // The "Advisor" demo login (Mona Hassan): one of her students has reviewed the schedule
    // and asked for a change, so her slot-change list has a request to decide
    const reem = named('Reem Sami');
    // (her draft, extra-hours request, review and slot change follow in part 3, in that order:
    // extra hours can only be requested while the schedule is still a draft)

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

    // 3. Extra hours, one demo login per state (REQ-83 to REQ-101): waiting for the coordinator,
    //    approved and waiting for a payment choice, paid from the wallet, and deferred to the
    //    next installment. Probation students cannot get extra hours, so these are all students
    //    in good standing; paying needs a draft that is not yet with the student.
    const extraHours = async (student, approve, hours = 2) => {
      const advisor = await advisorOf(student);
      // this service looks the student up by university ID, not by record id
      const universityId = student.studentProfile.studentId;
      const options = await getExtraHoursOptions(advisor, universityId);
      const course = options.courses[0];
      if (!course) throw new Error('no course to request extra hours for');
      const request = await createExtraHoursRequest(advisor, {
        studentId: universityId,
        courses: [
          { course: String(course._id), requestedHours: Math.min(hours, course.creditHours) },
        ],
      });
      if (approve)
        await decideExtraHoursRequest(await fresh(coordinator._id), request._id, {
          decision: 'APPROVED',
          responseNote: 'Approved for the requested courses and hours.',
        });
      return request;
    };

    // REQ-92: the university installment each advising student's deferred charges go on.
    // Reference data only an administrator supplies; here it is supplied for the demo.
    const advisingStudents = await User.find({
      role: ROLES.STUDENT,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
    });
    await scenario('an upcoming installment for every advising student', async () => {
      const dueAt = new Date(Date.now() + 75 * 24 * 60 * 60 * 1000);
      for (const student of advisingStudents)
        await UniversityInstallment.create({
          student: student._id,
          reference: 'Spring 2026/2027 · first installment',
          dueAt,
          isEligibleForDeferral: true,
        });
    });

    if (reem) {
      // Her advisor builds the draft first: extra hours are requested on a draft (REQ-90–92)
      await scenario('Reem: draft built by her advisor', () => buildAndSend(reem, false));
      await scenario('Reem: repeated and new course options for REQ-83', async () => {
        const student = await fresh(reem._id);
        const options = await getExtraHoursOptions(
          await advisorOf(reem),
          student.studentProfile.studentId,
        );
        if (
          isOnProbation(student.studentProfile) ||
          options.standardAllowance !== 30 ||
          options.isGraduatingWithinOneYear ||
          options.maximumExtraHours !== 3 ||
          !options.courses.some((course) => course.isRepeated) ||
          !options.courses.some((course) => !course.isRepeated)
        )
          throw new Error('Reem must have 30 standard hours and both course types available');
      });
      await scenario('Reem: extra-hours request waiting for the coordinator', () =>
        extraHours(reem, false),
      );
      // Then the advisor sends the schedule and Reem asks for a class change
      await scenario(
        'Reem: schedule sent, then a slot-change request for her advisor',
        async () => {
          const saved = await scheduleOf(reem._id, term._id);
          await markReadyForReview(reem._id, await advisorOf(reem), { version: saved.version });
          await askForSlotChange(reem, 'I have a lab job on that day. Another group, please.');
        },
      );
    }

    const graduationDemo = demoStudents.find(
      (student) => student.studentProfile.studentId === EXTRA_HOURS_GRADUATION_STUDENT_ID,
    );
    if (graduationDemo) {
      await scenario('Youssef: accepted graduation plan for REQ-83', async () => {
        const advisor = await advisorOf(graduationDemo);
        const course = await Course.findOne({ code: EXTRA_HOURS_GRADUATION_REMAINING_COURSE });
        if (!course) throw new Error('Graduation fixture course missing');
        await createAdvisingDraft(graduationDemo._id, advisor);
        const plan = await createPlan(
          {
            student: graduationDemo._id,
            terms: [term._id],
            items: [{ course: course._id, term: term._id }],
          },
          advisor,
        );
        const submitted = await submitPlan(plan._id, plan.version, advisor);
        await decidePlan(
          plan._id,
          {
            version: submitted.version,
            decision: 'APPROVED',
            responseNote: 'All remaining requirements fit in the current term.',
          },
          await fresh(coordinator._id),
        );
        const options = await getExtraHoursOptions(advisor, EXTRA_HOURS_GRADUATION_STUDENT_ID);
        if (
          !options.isGraduatingWithinOneYear ||
          options.maximumExtraHours <= 3 ||
          !options.courses.some((entry) => entry.code === course.code && entry.creditHours > 3)
        )
          throw new Error('Graduation fixture must support a request above three hours');
      });
    }

    // Mariam's processed schedule is reopened to add hours, paid from her wallet. (A second
    // request after paying would be refused: the schedule is no longer a draft, REQ-90–92)
    const mariam = named('Mariam Tarek');
    if (mariam) {
      await scenario('Mariam: processed schedule reopened by her advisor', async () => {
        const schedule = await scheduleOf(mariam._id, term._id);
        await reopenSchedule(mariam._id, await advisorOf(mariam), {
          version: schedule.version,
          reason: 'Adding a course the student needs to graduate this year.',
        });
      });
      await scenario('Mariam: extra hours approved and paid from the wallet', async () => {
        const request = await extraHours(mariam, true, 1);
        await selectSettlementOption(await fresh(mariam._id), request._id, {
          settlementOption: 'PAY_NOW',
        });
        await paymentService.start(await fresh(mariam._id), request._id, { method: 'WALLET' });
      });
    }

    // Dina's draft is still with her advisor; her approved hours go on the next installment
    const dina = named('Dina Ashraf');
    if (dina) {
      await scenario('Dina: extra hours deferred to the next installment', async () => {
        // her seeded status is a label only; the draft itself has not gone anywhere yet
        await moveAdvisingWorkflow(dina._id, {
          from: ['DEFERRED_TO_NEXT_INSTALLMENT'],
          to: 'DRAFT',
          blockingStep: 'Advisor draft',
        });
        const request = await extraHours(dina, true);
        await selectSettlementOption(await fresh(dina._id), request._id, {
          settlementOption: 'NEXT_INSTALLMENT',
        });
        const preview = await deferredChargeService.preview(await fresh(dina._id), request._id);
        await deferredChargeService.confirm(await fresh(dina._id), request._id, {
          installmentId: String(preview.installment._id),
          previewVersion: preview.previewVersion,
        });
      });
    }

    // 4. A schedule processed by its advisor (schedule history, processed schedule download)
    const ready = await User.findOne({
      email: 'seif.nader.demo@student.guc.edu.eg',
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
