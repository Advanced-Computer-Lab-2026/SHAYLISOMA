// Owner: Person 1 (Auth core). Other slices read these fields; ask before changing them.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  ACADEMIC_STANDING,
  ADVISING_REASONS,
  FACULTY,
  MAJORS,
  ROLES,
  STUDENT_TYPES,
  WORKFLOW_STATUSES,
  values,
} from '../constants/enums.js';
import { STUDENT_ID_REGEX, emailDomainForRole } from '../constants/rules.js';
import { noId, schemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;
const SALT_ROUNDS = 10;

const studentProfileSchema = new Schema(
  {
    studentId: {
      type: String,
      trim: true,
      match: [STUDENT_ID_REGEX, 'Student ID must look like 64-12345'],
    },
    studentType: { type: String, enum: values(STUDENT_TYPES), required: true },
    major: { type: String, enum: values(MAJORS), required: true },
    faculty: { type: String, enum: [FACULTY], default: FACULTY },
    currentSemester: { type: Number, min: 1, max: 10, required: true },
    gpa: { type: Number, min: 0.7, max: 5 }, // GUC scale: 0.7 best, 5.0 fail
    completedHours: { type: Number, min: 0, default: 0 },
    academicStanding: {
      type: String,
      enum: values(ACADEMIC_STANDING),
      default: ACADEMIC_STANDING.GOOD_STANDING,
    },
    consecutiveProbationSemesters: { type: Number, min: 0, default: 0 }, // Req 118
    advisingReason: { type: String, enum: [...values(ADVISING_REASONS), null], default: null },
    assignedAdvisor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    // REQ-14: team-approved history includes the current open assignment.
    advisorHistory: {
      type: [
        new Schema(
          {
            advisor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
            from: { type: Date, default: null },
            to: { type: Date, default: null },
          },
          noId,
        ),
      ],
      default: [],
    },
    // Written ONLY by services/workflow.service.js (Reqs 6, 59, 122)
    workflowStatus: {
      type: String,
      enum: values(WORKFLOW_STATUSES),
      default: WORKFLOW_STATUSES.NOT_STARTED,
    },
    blockingStep: { type: String, default: null },
    workflowUpdatedAt: { type: Date, default: Date.now },
    walletBalance: { type: Number, min: 0, default: 0 }, // EGP (Req 89)
  },
  noId,
);

const advisorProfileSchema = new Schema(
  {
    isInAdvisingSystem: { type: Boolean, default: false }, // Reqs 11–12
    addedAt: { type: Date, default: null },
    removedAt: { type: Date, default: null },
  },
  noId,
);

const userSchema = new Schema(
  {
    fullName: { type: String, required: [true, 'Full name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: values(ROLES), required: true },
    isActive: { type: Boolean, default: true }, // Req 10: deactivate, never delete

    // Req 2: one-time password reset (hashed, short-lived)
    resetOtpHash: { type: String, select: false },
    resetOtpExpiresAt: { type: Date, select: false },
    resetOtpAttempts: { type: Number, default: 0, select: false },
    // Bumped on every password reset; login tokens carrying an older number are rejected (REQ-2)
    sessionVersion: { type: Number, default: 0 },

    studentProfile: {
      type: studentProfileSchema,
      default: undefined,
      required: [
        function () {
          return this.role === ROLES.STUDENT;
        },
        'Students need a student profile',
      ],
    },
    advisorProfile: { type: advisorProfileSchema, default: undefined },
  },
  schemaOptions({
    hide: [
      'passwordHash',
      'resetOtpHash',
      'resetOtpExpiresAt',
      'resetOtpAttempts',
      'sessionVersion',
    ],
  }),
);

userSchema.index({ 'studentProfile.studentId': 1 }, { unique: true, sparse: true });
userSchema.index({
  role: 1,
  'studentProfile.studentType': 1,
  'studentProfile.workflowStatus': 1,
});
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ 'studentProfile.assignedAdvisor': 1 });

// Req 1: staff use @guc.edu.eg, students use @student.guc.edu.eg
userSchema.path('email').validate(function (email) {
  return !this.role || email.endsWith(emailDomainForRole(this.role));
}, 'Email must be a GUC email that matches the role');

userSchema.virtual('firstName').get(function () {
  return this.fullName?.split(' ')[0] ?? '';
});

userSchema.methods.setPassword = async function (plainPassword) {
  this.passwordHash = await bcrypt.hash(plainPassword, SALT_ROUNDS);
};

/** Needs the document to be loaded with `.select('+passwordHash')`. */
userSchema.methods.comparePassword = function (plainPassword) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(plainPassword, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
