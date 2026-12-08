// Opt-in PeerBridge fixture setup. The manifest labels every inserted result/profile/user and
// preserves reused students' previous advisor assignment for cleanup. Never run from app startup.
// Dry run: node server/src/features/peerBridge/seedPeerBridgeDemo.js
// Create:  node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <name> --demo-data
// Remove:  node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <name> --remove-demo-data
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../../config/db.js';
import { env } from '../../config/env.js';
import { PEER_BRIDGE_SETTINGS_KEY } from './peerBridge.constants.js';
import { PeerBridgeSettings } from './models/PeerBridgeSettings.js';
import { User } from '../../models/User.js';
import { Course } from '../../models/Course.js';
import { CourseResult } from '../../models/CourseResult.js';
import { AcademicTerm } from '../../models/AcademicTerm.js';
import { Notification } from '../../models/Notification.js';
import {
  ROLES,
  STUDENT_TYPES,
  MAJORS,
  RESULT_PERIODS,
  RESULT_STATUSES,
} from '../../constants/enums.js';
import { PeerBridgeTutorProfile } from './models/PeerBridgeTutorProfile.js';
import { PeerBridgeSession } from './models/PeerBridgeSession.js';
import { PeerBridgeFeedback } from './models/PeerBridgeFeedback.js';
import { PeerBridgeAdvisorRecommendation } from './models/PeerBridgeAdvisorRecommendation.js';
import { PeerBridgeDemoManifest } from './models/PeerBridgeDemoManifest.js';
import bcrypt from 'bcryptjs';

const DEMO_KEY = 'PEER_BRIDGE_SPRINT_3';
const DEMO_LABEL = 'PeerBridge Sprint 3 demo fixture';
const demoStudents = [
  ...Array.from({ length: 4 }, (_, index) => ({
    email: `peerbridge.tutor${index + 1}.demo@student.guc.edu.eg`,
    name: `PeerBridge Tutor ${index + 1}`,
    id: `97-${71001 + index}`,
    kind: 'TUTOR',
  })),
  ...Array.from({ length: 2 }, (_, index) => ({
    email: `peerbridge.noteligible${index + 1}.demo@student.guc.edu.eg`,
    name: `PeerBridge Not Eligible ${index + 1}`,
    id: `97-${71005 + index}`,
    kind: 'NOT_ELIGIBLE',
  })),
  ...Array.from({ length: 3 }, (_, index) => ({
    email: `peerbridge.advisee${index + 1}.demo@student.guc.edu.eg`,
    name: `PeerBridge Advising Student ${index + 1}`,
    id: `97-${71007 + index}`,
    kind: 'ADVISING',
  })),
];

async function removeDemoData() {
  const manifest = await PeerBridgeDemoManifest.findOne({ key: DEMO_KEY });
  if (!manifest) return 'No PeerBridge demo fixture found';
  await CourseResult.deleteMany({ _id: { $in: manifest.courseResults } });
  await PeerBridgeSession.deleteMany({ _id: { $in: manifest.sessions } });
  await PeerBridgeFeedback.deleteMany({ _id: { $in: manifest.feedback } });
  await PeerBridgeAdvisorRecommendation.deleteMany({
    _id: { $in: manifest.advisorRecommendations },
  });
  await Notification.deleteMany({ _id: { $in: manifest.notifications } });
  await PeerBridgeTutorProfile.deleteMany({ _id: { $in: manifest.tutorProfiles } });
  for (const entry of manifest.tutorProfileRestorations) {
    await PeerBridgeTutorProfile.updateOne({ _id: entry.profile }, { $set: entry.previous });
  }
  for (const assignment of manifest.advisorAssignments) {
    await User.updateOne(
      { _id: assignment.student },
      { $set: { 'studentProfile.assignedAdvisor': assignment.previousAdvisor } },
    );
  }
  const createdIds = manifest.users
    .filter((entry) => entry.createdByScript)
    .map((entry) => entry.record);
  if (createdIds.length) await User.deleteMany({ _id: { $in: createdIds } });
  await manifest.deleteOne();
  return 'PeerBridge demo fixture removed';
}

async function ensureDemoStudent(definition, advisor = null) {
  let user = await User.findOne({ email: definition.email });
  let createdByScript = false;
  if (!user) {
    const studentType =
      definition.kind === 'ADVISING' ? STUDENT_TYPES.ADVISING : STUDENT_TYPES.NORMAL;
    user = new User({
      fullName: definition.name,
      email: definition.email,
      passwordHash: await bcrypt.hash(env.SEED_PASSWORD, 10),
      role: ROLES.STUDENT,
      isActive: true,
      studentProfile: {
        studentId: definition.id,
        studentType,
        major: MAJORS.CS,
        currentSemester: 4,
        assignedAdvisor: advisor?._id ?? null,
      },
    });
    await user.save();
    createdByScript = true;
  }
  const expectedType =
    definition.kind === 'ADVISING' ? STUDENT_TYPES.ADVISING : STUDENT_TYPES.NORMAL;
  if (user.role !== ROLES.STUDENT || user.studentProfile?.studentType !== expectedType) {
    throw new Error(
      `Existing demo email ${definition.email} does not have the expected student type`,
    );
  }
  return { user, createdByScript };
}

async function seedDemoData() {
  await removeDemoData();
  const courses = await Course.find().sort({ code: 1 }).limit(3);
  if (courses.length < 3) throw new Error('Seed the course catalogue before PeerBridge demo data');
  const manifest = await PeerBridgeDemoManifest.create({ key: DEMO_KEY, label: DEMO_LABEL });
  const advisorEmail = 'peerbridge.advisor.demo@guc.edu.eg';
  let advisor = await User.findOne({ email: advisorEmail });
  let advisorCreated = false;
  if (!advisor) {
    advisor = new User({
      fullName: 'PeerBridge Demo Advisor',
      email: advisorEmail,
      passwordHash: await bcrypt.hash(env.SEED_PASSWORD, 10),
      role: ROLES.ADVISOR,
      advisorProfile: { isInAdvisingSystem: true, addedAt: new Date() },
    });
    await advisor.save();
    advisorCreated = true;
  } else if (advisor.role !== ROLES.ADVISOR) {
    throw new Error(`Existing demo email ${advisorEmail} is not an Advisor account`);
  } else if (!advisor.isActive || !advisor.advisorProfile?.isInAdvisingSystem) {
    throw new Error(
      `Existing demo Advisor ${advisorEmail} must be active and in the advising system`,
    );
  }
  if (advisorCreated) {
    manifest.users.push({ record: advisor._id, createdByScript: true });
    await manifest.save();
  }
  const otherAdvisorEmail = 'peerbridge.otheradvisor.demo@guc.edu.eg';
  let otherAdvisor = await User.findOne({ email: otherAdvisorEmail });
  if (!otherAdvisor) {
    otherAdvisor = new User({
      fullName: 'PeerBridge Other Advisor',
      email: otherAdvisorEmail,
      passwordHash: await bcrypt.hash(env.SEED_PASSWORD, 10),
      role: ROLES.ADVISOR,
      advisorProfile: { isInAdvisingSystem: true, addedAt: new Date() },
    });
    await otherAdvisor.save();
    manifest.users.push({ record: otherAdvisor._id, createdByScript: true });
    await manifest.save();
  } else if (
    otherAdvisor.role !== ROLES.ADVISOR ||
    !otherAdvisor.isActive ||
    !otherAdvisor.advisorProfile?.isInAdvisingSystem
  ) {
    throw new Error(
      `Existing demo Advisor ${otherAdvisorEmail} must be active and in the advising system`,
    );
  }
  const results = [];
  const managed = [];
  const tutorStudents = [];
  const advisingStudents = [];

  for (const definition of demoStudents) {
    const { user, createdByScript } = await ensureDemoStudent(
      definition,
      definition.kind === 'ADVISING' ? advisor : null,
    );
    manifest.users.push({ record: user._id, createdByScript });
    await manifest.save();
    managed.push(user);
    if (definition.kind === 'TUTOR') tutorStudents.push(user);
    if (definition.kind === 'ADVISING') {
      if (!createdByScript) {
        manifest.advisorAssignments.push({
          student: user._id,
          previousAdvisor: user.studentProfile.assignedAdvisor ?? null,
        });
        await manifest.save();
      }
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            'studentProfile.assignedAdvisor': advisor._id,
          },
        },
      );
      advisingStudents.push(user);
    }
  }
  const makeResult = (student, course, year, period, grade, status) => ({
    student,
    course: course._id,
    academicYear: year,
    period,
    grade,
    status,
    creditHours: course.creditHours,
  });
  for (const student of tutorStudents) {
    for (const [year, period] of [
      ['2023/2024', RESULT_PERIODS.WINTER],
      ['2024/2025', RESULT_PERIODS.SPRING],
    ]) {
      for (const course of courses)
        results.push(makeResult(student._id, course, year, period, 'B', RESULT_STATUSES.PASSED));
    }
  }
  const lowStudent = managed.find((student) => student.email.includes('noteligible1'));
  const shortStudent = managed.find((student) => student.email.includes('noteligible2'));
  for (const course of courses)
    results.push(
      makeResult(
        lowStudent._id,
        course,
        '2024/2025',
        RESULT_PERIODS.SPRING,
        'F',
        RESULT_STATUSES.FAILED,
      ),
    );
  for (const course of courses)
    results.push(
      makeResult(
        shortStudent._id,
        course,
        '2024/2025',
        RESULT_PERIODS.SPRING,
        'B',
        RESULT_STATUSES.PASSED,
      ),
    );
  for (const student of advisingStudents)
    results.push(
      makeResult(
        student._id,
        courses[0],
        '2024/2025',
        RESULT_PERIODS.SPRING,
        'F',
        RESULT_STATUSES.FAILED,
      ),
    );
  const createdResults = await CourseResult.insertMany(results);
  manifest.courseResults = createdResults.map((result) => result._id);
  await manifest.save();
  for (const student of tutorStudents) {
    const existingProfile = await PeerBridgeTutorProfile.findOne({ student: student._id });
    const profile = await PeerBridgeTutorProfile.findOneAndUpdate(
      { student: student._id },
      {
        $set: {
          preferredCourses: courses.map((course) => course._id),
          availability: [
            { day: 'MON', startTime: '09:00', endTime: '12:00' },
            { day: 'WED', startTime: '13:00', endTime: '16:00' },
          ],
          isVolunteering: true,
        },
        $setOnInsert: { student: student._id, volunteeredAt: new Date() },
      },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
    );
    if (existingProfile) {
      manifest.tutorProfileRestorations.push({
        profile: profile._id,
        previous: {
          preferredCourses: existingProfile.preferredCourses,
          availability: existingProfile.availability,
          isVolunteering: existingProfile.isVolunteering,
          volunteeredAt: existingProfile.volunteeredAt,
        },
      });
    } else {
      manifest.tutorProfiles.push(profile._id);
    }
    await manifest.save();
  }
  const currentTerm = await AcademicTerm.findOne({ isCurrent: true }).lean();
  if (!currentTerm) throw new Error('Create a current academic term before PeerBridge demo data');
  const afterPeriod = {
    WINTER: RESULT_PERIODS.SPRING,
    SPRING: RESULT_PERIODS.SUMMER,
    SUMMER: RESULT_PERIODS.WINTER,
  }[currentTerm.season];
  let afterYear = currentTerm.academicYear;
  if (currentTerm.season === 'SUMMER') {
    const nextStart = Number(currentTerm.academicYear.slice(0, 4)) + 1;
    afterYear = `${nextStart}/${nextStart + 1}`;
  }
  const completedAt = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const demoCompleted = await PeerBridgeSession.create({
    tutor: tutorStudents[0]._id,
    student: advisingStudents[0]._id,
    course: courses[0]._id,
    startsAt: new Date(completedAt.getTime() - 60 * 60 * 1000),
    endsAt: completedAt,
    duration: 60,
    mode: 'ONLINE',
    meetingLink: 'https://meet.example.test/peerbridge-demo',
    note: `${DEMO_LABEL}: completed tutoring session`,
    status: 'COMPLETED',
  });
  manifest.sessions.push(demoCompleted._id);
  const completedFeedback = await PeerBridgeFeedback.insertMany([
    {
      session: demoCompleted._id,
      student: advisingStudents[0]._id,
      tutor: tutorStudents[0]._id,
      submittedBy: advisingStudents[0]._id,
      fromRole: 'STUDENT',
      rating: 5,
      comment: `${DEMO_LABEL}: helpful session`,
    },
    {
      session: demoCompleted._id,
      student: advisingStudents[0]._id,
      tutor: tutorStudents[0]._id,
      submittedBy: tutorStudents[0]._id,
      fromRole: 'TUTOR',
      rating: 4,
      comment: `${DEMO_LABEL}: prepared student`,
    },
  ]);
  manifest.feedback.push(...completedFeedback.map((entry) => entry._id));
  const afterResult = await CourseResult.create({
    student: advisingStudents[0]._id,
    course: courses[0]._id,
    academicYear: afterYear,
    period: afterPeriod,
    grade: 'B',
    status: RESULT_STATUSES.PASSED,
    creditHours: courses[0].creditHours,
  });
  manifest.courseResults.push(afterResult._id);
  const advisorFlag = await PeerBridgeAdvisorRecommendation.create({
    advisor: advisor._id,
    student: advisingStudents[0]._id,
    course: courses[1]._id,
    suggestedTutor: tutorStudents[0]._id,
    note: `${DEMO_LABEL}: review this course with your tutor`,
  });
  manifest.advisorRecommendations.push(advisorFlag._id);
  const advisorNotification = await Notification.create({
    user: advisingStudents[0]._id,
    type: 'ADVISOR_TUTORING_RECOMMENDATION',
    title: 'Your Advisor recommends a tutoring course',
    message: `${DEMO_LABEL}: ${courses[1].code} is recommended. Open Find a tutor to request a session.`,
    link: '/find-a-tutor',
  });
  manifest.notifications.push(advisorNotification._id);
  await manifest.save();
  return `Created ${manifest.users.length} labeled users, ${manifest.courseResults.length} labeled CourseResults, ${manifest.tutorProfiles.length} tutor profiles, 1 completed session, 2 feedback entries, and 1 Advisor recommendation/notification. Manifest ${manifest._id}.`;
}

async function run() {
  const apply = process.argv.includes('--apply');
  const demoData = process.argv.includes('--demo-data');
  const removeData = process.argv.includes('--remove-demo-data');
  const expectDbIndex = process.argv.indexOf('--expect-db');
  const expectedDb = expectDbIndex >= 0 ? process.argv[expectDbIndex + 1] : null;

  if (!apply) {
    console.info(
      'Dry run only. Use --apply --expect-db <name> --demo-data to create the demo fixture, or --remove-demo-data to remove it.',
    );
    return;
  }
  const uri = env.MONGO_URI.trim();
  const uriParts = /^(mongodb(?:\+srv)?:\/\/)([^/?#]+)/i.exec(uri);
  const authority = uriParts?.[2] ?? '';
  const rawHost = authority.slice(authority.lastIndexOf('@') + 1);
  const host = (rawHost.startsWith('[') ? rawHost.slice(1, rawHost.indexOf(']')) : rawHost.split(':')[0]).toLowerCase();
  const isLocalTarget = host === 'localhost' || host === '::1' || /^127(?:\.\d{1,3}){3}$/.test(host);
  const isSrvTarget = uriParts?.[1].toLowerCase() === 'mongodb+srv://';
  if (!expectedDb && (isSrvTarget || !isLocalTarget))
    throw new Error('Pass --expect-db before using an Atlas or non-local MongoDB target');
  if (!expectedDb) throw new Error('Pass --expect-db with the exact target database name');
  if (env.isProduction) throw new Error('PeerBridge demo fixtures cannot run in production');
  if (demoData && !env.SEED_PASSWORD)
    throw new Error('Set SEED_PASSWORD to create demo login accounts');

  await connectDB();
  try {
    if (mongoose.connection.name !== expectedDb) {
      throw new Error('Connected database does not match --expect-db; no seed writes were made');
    }
    let summary = 'Settings already exist';
    const result = await PeerBridgeSettings.updateOne(
      { key: PEER_BRIDGE_SETTINGS_KEY },
      { $setOnInsert: { key: PEER_BRIDGE_SETTINGS_KEY } },
      { upsert: true, setDefaultsOnInsert: true, runValidators: true },
    );
    if (result.upsertedCount) summary = 'Default PeerBridge settings created';
    if (removeData) summary = await removeDemoData();
    else if (demoData) summary = await seedDemoData();
    console.info(
      `${summary}. Collections written: peerbridgesettings, users, courseresults, peerbridgetutorprofiles, peerbridgesessions, peerbridgefeedbacks, peerbridgeadvisorrecommendations, notifications, peerbridgedemomanifests.`,
    );
  } finally {
    await disconnectDB();
  }
}

const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  run().catch(async (error) => {
    console.error(error.message);
    if (mongoose.connection.readyState !== 0) await disconnectDB();
    process.exitCode = 1;
  });
}
