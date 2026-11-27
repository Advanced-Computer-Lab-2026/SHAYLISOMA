import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/enums.js';
import { AcademicTerm, Course, CourseResult, User } from '../models/index.js';
import { buildSeedCourseResults } from './data/courseResults.js';

export async function seedAdvisingStudent(makeAccount, validate) {
  const { fullName, studentProfile } = makeAccount(null);
  try {
    if (!env.SEED_PASSWORD || env.SEED_PASSWORD.length < 8) {
      throw new Error('Set SEED_PASSWORD (min 8 characters) in server/.env.');
    }

    const connection = await connectDB();
    const passwordHash = await bcrypt.hash(env.SEED_PASSWORD, 10);
    const created = await connection.transaction(async (session) => {
      if (
        await User.exists({
          'studentProfile.studentId': studentProfile.studentId,
        }).session(session)
      ) {
        return false;
      }

      const advisor = await User.findOne({
        email: 'advisor1.demo@guc.edu.eg',
        role: ROLES.ADVISOR,
      }).session(session);
      const term = await AcademicTerm.exists({ isCurrent: true }).session(session);
      if (!advisor || !term)
        throw new Error('An existing demo advisor and current academic term are required.');

      const courses = await Course.find()
        .select('code creditHours majors recommendedSemester type')
        .session(session)
        .lean();
      const account = makeAccount(advisor._id);
      const student = new User({ ...account, passwordHash });
      const { results, gpa, completedHours, standing } = buildSeedCourseResults(student, courses);
      validate({ results, gpa, completedHours, standing });

      student.studentProfile.gpa = gpa;
      student.studentProfile.completedHours = completedHours;
      student.studentProfile.academicStanding = standing;
      await student.save({ session });
      await CourseResult.insertMany(results, { session });
      return true;
    });

    console.info(
      created ? `${fullName} and course results are ready.` : `${fullName} already exists.`,
    );
  } catch (error) {
    console.error(`Could not add ${fullName}:`, error.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}
